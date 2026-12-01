// SPDX-License-Identifier: GPL-3.0-or-later

import { Assert } from "./Assert.js";
import { AsyncLock } from "../Utils/AsyncUtils.js";
import { ImplementationError } from "../Errors/ImplementationError.js";

/**
 * @template T
 * @typedef {(offset:number, count:number) => Promise<T[]>} CollectionRetriever
 */

/**
 * @template T
 * @typedef {(query:string) => CollectionRetriever<T>} CollectionRetrieverConstructor
 */

/**
 * @typedef {("collectionEnd"|"maximumLength"|"breakPredicate")} CollectionPreloadResult
 */

/**
 * @template T
 * @typedef {(index:number, item:T, chunkSize:number)=>boolean} CollectionPreloadBreakPredicate
 */

/**
 * @template T
 * @typedef {(value:T)=>boolean} CollectionFilterPredicate
 */

const preloadUntilAsync = Symbol();
const getFromCache = Symbol();

/** 
 * @template T 
 */
export class CachedCollection {
   /** @type {number?} */
   get length() {
      if (this.#finalChunkIndex === null) {
         return null;
      } else if (this.#finalChunkIndex === 0) {
         return this.#cachedChunkSizes[0] ?? null;
      } else {
         let finalChunkSize = this.#cachedChunkSizes[this.#finalChunkIndex] ?? null;
         if (finalChunkSize !== null) {
            return (this.#finalChunkIndex * this.#updateChunkSize) + finalChunkSize;
         } else {
            return null;
         }
      }
   }

   get isCachedCompletely() { return this.#finalChunkIndex != null; }

   get updateChunkSize() { return this.#updateChunkSize; }

   /** @readonly @type {number} */
   #updateChunkSize;
   /** @type {(T|undefined)[]} */
   #cache = [];
   /** @type {(number|undefined)[]} */
   #cachedChunkSizes = [];
   /** @type {number?} */
   #finalChunkIndex = null;

   /** @type {AsyncLock} */
   #cacheLock = new AsyncLock();
   /** @type {CollectionRetriever<T>} */
   #collectionRetriever;  

   /**
    * @param {CollectionRetriever<T>} collectionRetriever 
    * @param {number} [updateChunkSize=10]
    * @throws {ArgumentError}
    */
   constructor(collectionRetriever, updateChunkSize = 10) {
      Assert.function(collectionRetriever, "collectionRetriever");
      Assert.numberPositiveOrZero(updateChunkSize, "updateChunkSize");

      this.#collectionRetriever = collectionRetriever;
      this.#updateChunkSize = updateChunkSize;
   }

   /**
    * @param {number} index 
    * @returns {Promise<T?>}
    */
   async getAsync(index) {
      let item = null;
      if (isFinite(index) && index >= 0) {
         await this.#cacheLock.lockAsync(async () => {
            await this.#ensureRangeCached(index, 1);
            item = this.#cache[index] ?? null;
         });
      }
      return item;
   }

   /**
    * @param {number} index
    * @param {number} count  
    * @returns {Promise<T[]>}
    */
   async getRangeAsync(index, count) {
      let items = [];
      await this.#cacheLock.lockAsync(async () => {
         await this.#ensureRangeCached(index, count);
         for (let i = 0; i < count; i++) {
            let item = this.#cache[index + i];
            if (item === undefined) { 
               break;
            }
            items.push(item);
         }
      });
      return items;
   }

   /**
    * @param {number} [maximumLength=10000]
    * @param {boolean} [forceReload=false]
    * @returns {Promise<boolean>}
    */
   async preloadAsync(maximumLength = 10_000, forceReload = false) {
      let preloadCompleted = false;
      if (this.length === null || forceReload) {
         await this.#cacheLock.lockAsync(async () => {
            for (let i = 0; i < maximumLength; i += this.#updateChunkSize) {
               let itemsCount = await this.#ensureRangeCached(i, this.#updateChunkSize);
               if (itemsCount < this.#updateChunkSize) {
                  preloadCompleted = true;
                  break;
               }
            }
         });
      }
      return preloadCompleted;
   }

   /**
    * @returns {CollectionRetriever<T>}
    */
   toCollectionRetriever() {
      return async (offset, count) => await this.getRangeAsync(offset, count);
   }

   /**
    * @param {CollectionFilterPredicate<T>} filter 
    * @returns {CachedCollection<T>}
    */
   withFilter(filter) {
      return new FilteredCachedCollection(this.#collectionRetriever, filter, this.#updateChunkSize);
   }

   /**
    * @protected
    * @param {CollectionPreloadBreakPredicate<T>?} breakPredicate
    * A predicate function executed on every element of each cached chunk that can return true to 
    * stop the preloading after the current chunk (or false to continue preloading).
    * @param {()=>number} beforePreloadCallback Preparations executed within a locked context.
    * Returns the index of where the preloading should be started.
    * @param {(preloadResult:CollectionPreloadResult)=>void} afterPreloadCallback
    * @param {number} [maximumLength=10000]
    * @param {boolean} [forceReload=false]
    * @returns {Promise<CollectionPreloadResult>}
    */
   async [preloadUntilAsync](breakPredicate, beforePreloadCallback, afterPreloadCallback,
      maximumLength = 10_000, forceReload = false) {
      /** @type {CollectionPreloadResult} */
      let result = "maximumLength";

      if (this.length === null || forceReload) {
         await this.#cacheLock.lockAsync(async () => {
            beforePreloadCallback();

            for (let i = 0; i < maximumLength; i += this.#updateChunkSize) {
               let itemsCount = await this.#ensureRangeCached(i, this.#updateChunkSize);               

               let breakPreload = false;
               if (breakPredicate != null) {
                  for (let j = i; j < (i + itemsCount); j++) {
                     let cacheItem = this.#cache[j];
                     if (cacheItem !== undefined) {
                        breakPreload = breakPredicate(j, cacheItem, itemsCount) === true;
                        if (breakPreload) {
                           break;
                        }
                     }
                  }
               }

               if (breakPreload) {
                  result = "breakPredicate";
                  break;
               } else if (itemsCount < this.#updateChunkSize) {
                  result = "collectionEnd";
                  break;
               }
            }

            afterPreloadCallback(result);
         });
      }

      return result;
   }

   /**
    * @protected
    * @param {number} index 
    * @returns {T|undefined}
    */
   [getFromCache](index) {
      return this.#cache[index];
   }

   /**
    * @param {number} index 
    * @param {number} count 
    * @param {boolean} [forceReload = false]
    * @returns {Promise<number>}
    */
   async #ensureRangeCached(index, count, forceReload = false) {
      let chunkStartIndex = Math.floor(index / this.#updateChunkSize);
      let chunkEndIndex = Math.floor((index + count) / this.#updateChunkSize);
      let chunkCount = (chunkEndIndex - chunkStartIndex) + 1;

      let actualChunkLength = 0;
      for (let i = 0; i < chunkCount; i++) {
         actualChunkLength = await this.#cacheChunkAsync(chunkStartIndex + i, forceReload);
         if (actualChunkLength === 0) {
            break;
         }
      }

      let collectionLength = this.length;

      if (collectionLength !== null) {
         return (count - Math.max(0, (index + count) - collectionLength));
      } else {
         return actualChunkLength;
      }
   }

   /**
    * Ensures a specific chunk of the collection is cached.
    * @param {number} chunkIndex 
    * @param {boolean} [forceReload=false]
    * @returns The amount of items in the specified chunk.
    */
   async #cacheChunkAsync(chunkIndex, forceReload = false) {
      Assert.numberIntegerPositiveOrZero(chunkIndex, "chunkIndex");

      let currentChunkSize = this.#cachedChunkSizes[chunkIndex];
      if (currentChunkSize !== undefined && currentChunkSize > 0 && !forceReload) {
         // The chunk is (at least) partially cached, so return the chunk size.
         return currentChunkSize;
      } else if (currentChunkSize === 0 && !forceReload) {
         // The chunk was outside the content provider range, so return 0.
         return 0;
      } else {
         let chunkItemsCount = 0;
         let chunkStartIndex = chunkIndex * this.#updateChunkSize;

         /** @type {T[]} */
         let chunkItems = [];
         try {
            chunkItems = await this.#collectionRetriever(chunkStartIndex, this.#updateChunkSize);
         } catch (error) {
            console.error(`Failed caching chunk #${chunkIndex} (maxSize=${this.#updateChunkSize}): ${error}.`);
         }

         for (let i = 0; i < chunkItems.length; i++) {
            let cacheIndex = chunkStartIndex + i;
            let chunkItem = chunkItems[i]; 
            if (chunkItem === undefined) {
               break;
            }
            
            this.#cache[cacheIndex] = chunkItem;
            chunkItemsCount++;
         }

         this.#cachedChunkSizes[chunkIndex] = chunkItemsCount;

         if (chunkItemsCount < this.#updateChunkSize) {
            if (chunkItemsCount > 0 || chunkIndex === 0) {
               // The final chunk is (partly) populated (e.g. updateChunkSize = 10, length = 25, requested #20)
               this.#finalChunkIndex = chunkIndex;
            } else {
               // The final chunk is completely empty (e.g. updateChunkSize = 10, length = 20, requested #20)
               this.#finalChunkIndex = chunkIndex - 1;
            }
         }

         return chunkItemsCount;
      }
   }
}

/**
 * @template T
 */
class FilteredCachedCollection extends CachedCollection {   
   get length() {
      let baseLength = super.length;
      if (baseLength != null) {
         if (this.#itemMapCompleted) {
            return this.#itemMap.length;
         } else {
            return null;
         }
      } else {
         return null;
      }
   }
   
   get isCachedCompletely() {
      return this.#itemMapCompleted;
   }

   /** @typedef {import("./CachedCollection.js").CollectionPreloadResult} CollectionPreloadResult */

   /** @type {CollectionFilterPredicate<T>} */
   #filter;
   /** @type {number[]} */
   #itemMap = [];
   /** @type {boolean} */
   #itemMapCompleted = false;

   /**
    * @param {CollectionRetriever<T>} collectionRetriever 
    * @param {CollectionFilterPredicate<T>} filter 
    * @param {number} [updateChunkSize=10]
    */
   constructor(collectionRetriever, filter, updateChunkSize = 10) {
      super(collectionRetriever, updateChunkSize);
      this.#filter = filter;
   }
   
   /**
    * @param {number} index 
    * @returns {Promise<T?>}
    */
   async getAsync(index) {
      await this.#buildItemMapAsync(index);

      let targetIndex = this.#itemMap[index];
      if (targetIndex === undefined) {
         return null;
      } else {
         return super[getFromCache](targetIndex);
      }
   }

   /**
    * @param {number} index
    * @param {number} count  
    * @returns {Promise<T[]>}
    */
   async getRangeAsync(index, count) {
      await this.#buildItemMapAsync(index + count);

      let items = [];
      for (let i = 0; i < count; i++) {
         let targetIndex = this.#itemMap[i + index];
         if (targetIndex === undefined) {
            break;
         }
         let targetItem = super[getFromCache](targetIndex);
         items.push(targetItem);
      }
      
      return items;
   }

   /**
    * @param {number} [maximumLength=10000]
    * @param {boolean} [forceReload=false]
    * @returns {Promise<boolean>}
    */
   async preloadAsync(maximumLength = 10_000, forceReload = false) {
      await this.#buildItemMapAsync(maximumLength, maximumLength, forceReload);
      return this.isCachedCompletely;
   }

   /**
    * @returns {CollectionRetriever<T>}
    */
   toCollectionRetriever() {
      return async (offset, count) => await this.getRangeAsync(offset, count);
   }

   /**
    * @param {number} untilIndex
    * @param {boolean} [forceReload=false]
    */
   async #buildItemMapAsync(untilIndex, maximumLength = 10_000, forceReload = false) {
      let itemIndex = 0;

      let beforePreloadCallback = () => {
         if (forceReload) {
            this.#itemMap = [];
            this.#itemMapCompleted = false;
         }
         itemIndex = this.#itemMap.length > 0 ? this.#itemMap[this.#itemMap.length - 1] + 1 : 0;
         return itemIndex;
      };

      let expectedNewMappingsCount = 0;
      /** 
       * Preload at least until the "untilIndex" is reached, then continue preload until the first
       * item matching the filter is encountered (or the maximumLength of the preloadUntilAsync).
       * @type {import("./CachedCollection.js").CollectionPreloadBreakPredicate<T>} 
       */
      let breakPredicate = (index, item) => {
         if (index < itemIndex) {
            return false;
         }
         if (index >= itemIndex) {
            let include = this.#filter(item);
            if (include) {
               expectedNewMappingsCount++;
            }
         }
         if (((expectedNewMappingsCount) + itemIndex) >= untilIndex) {
            return true;
         }
         return false;
      };

      let afterPreloadCallback = (/** @type {CollectionPreloadResult} */ preloadResult) => {
         let mappedItems = 0;
         for (;; itemIndex++) {
            let cacheItem = super[getFromCache](itemIndex);
            if (cacheItem === undefined && super.length != null) {
               this.#itemMapCompleted = true;
               break;
            }
            if (this.#filter(cacheItem) === true) {
               this.#itemMap.push(itemIndex);
               mappedItems++;
            }
            if (this.#itemMap.length > untilIndex) {
               break;
            }
            if (itemIndex >= maximumLength) {
               throw new ImplementationError();
            }
         }
      };

      await super[preloadUntilAsync](breakPredicate, beforePreloadCallback, afterPreloadCallback,
         10_000, forceReload);
   }
}