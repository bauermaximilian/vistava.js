// SPDX-License-Identifier: GPL-3.0-or-later

import { InvalidOperationError } from "../Errors/InvalidOperationError.js";
import { Assert } from "./Assert.js";
import { CachedCollection } from "./CachedCollection.js";

export class CachedCollectionFilteredTests {
   #length = 100;
   #updateChunkSize = 25;

   constructor_execute_initializesProperly() {
      let filteredCollection = new CachedCollection(
         this.#createBaseCollection(this.#length)
            .toCollectionRetriever(), this.#updateChunkSize).withFilter(v => true);
      
      Assert.equals(null, filteredCollection.length);
      Assert.false(filteredCollection.isCachedCompletely);
   }

   async preload_allUnfiltered_updatesProperties() {
      let filteredCollection = new CachedCollection(
         this.#createBaseCollection(this.#length)
            .toCollectionRetriever(), this.#updateChunkSize).withFilter(v => true);
      
      await filteredCollection.preloadAsync();

      Assert.equals(this.#length, filteredCollection.length);
      Assert.true(filteredCollection.isCachedCompletely);
   }

   async preload_allFilterOdd_updatesProperties() {
      let filteredCollection = new CachedCollection(
         this.#createBaseCollection(this.#length)
            .toCollectionRetriever(), this.#updateChunkSize)
         .withFilter(v => (v % 2 === 0));
      
      await filteredCollection.preloadAsync();

      Assert.equals(this.#length / 2, filteredCollection.length);
      Assert.true(filteredCollection.isCachedCompletely);
   }

   async preload_allFilterSingle_updatesProperties() {
      let filteredCollection = new CachedCollection(
         this.#createBaseCollection(this.#length)
            .toCollectionRetriever(), this.#updateChunkSize).withFilter(v => v === 0);
      
      await filteredCollection.preloadAsync();

      Assert.equals(1, filteredCollection.length);
      Assert.true(filteredCollection.isCachedCompletely);
   }

   async preload_allFilterNone_updatesProperties() {
      let filteredCollection = new CachedCollection(
         this.#createBaseCollection(this.#length)
            .toCollectionRetriever(), this.#updateChunkSize).withFilter(v => false);
      
      await filteredCollection.preloadAsync();

      Assert.equals(0, filteredCollection.length);
      Assert.true(filteredCollection.isCachedCompletely);
   }

   async preload_allFilterAll_updatesProperties() {
      let filteredCollection = new CachedCollection(
         this.#createBaseCollection(this.#length).toCollectionRetriever(), this.#updateChunkSize)
         .withFilter(v => false);
      
      await filteredCollection.preloadAsync();

      Assert.equals(0, filteredCollection.length);
      Assert.true(filteredCollection.isCachedCompletely);
   }

   async getRangeAsync_noFilter_itemsMatch() {
      let filteredCollection = new CachedCollection(
         this.#createBaseCollection(this.#length)
            .toCollectionRetriever(), this.#updateChunkSize).withFilter(v => true);
      
      let actualRange = [];
      for (let i = 0; i < this.#length + 1; i += 10) {
         actualRange = [...actualRange, ...(await filteredCollection.getRangeAsync(i, 10))];         
      }

      for (let i = 0; i < this.#length; i++) {
         Assert.equals(i, actualRange[i]);
      }
      Assert.true(filteredCollection.isCachedCompletely);
   }

   async getRangeAsync_filterOddNumbers_itemsMatch() {
      let filteredCollection = new CachedCollection(
         this.#createBaseCollection(this.#length)
            .toCollectionRetriever(), this.#updateChunkSize).withFilter(v => (v % 2 === 0));     
      let expectedRange = [];
      for (let i = 0; i < this.#length; i++) {
         if (i % 2 === 0) {
            expectedRange.push(i);
         }
      }

      let actualRange = [];
      for (let i = 0; i < this.#length + 1; i += 10) {
         actualRange = [...actualRange, ...(await filteredCollection.getRangeAsync(i, 10))];         
      }
      
      Assert.equals(expectedRange.length, actualRange.length);
      for (let i = 0; i < expectedRange.length; i++) {
         Assert.equals(expectedRange[i], actualRange[i]);
      }
      Assert.true(filteredCollection.isCachedCompletely);
   }

   async getRangeAsync_filterNull_itemsMatch() {
      let filteredCollection = new CachedCollection(
         this.#createBaseCollectionWithNullValues(this.#length)
            .toCollectionRetriever(), this.#updateChunkSize).withFilter(v => v !== null);     
      let expectedRange = [];
      for (let i = 0; i < this.#length; i++) {
         if (i % 2 === 0) {
            expectedRange.push(i);
         }
      }

      let actualRange = [];
      for (let i = 0; i < this.#length + 1; i += 10) {
         actualRange = [...actualRange, ...(await filteredCollection.getRangeAsync(i, 10))];         
      }
      
      Assert.equals(expectedRange.length, actualRange.length);
      for (let i = 0; i < expectedRange.length; i++) {
         Assert.equals(expectedRange[i], actualRange[i]);
      }
      Assert.true(filteredCollection.isCachedCompletely);
   }

   async getAsync_filterOddNumbers_itemsMatch() {
      let filteredCollection = new CachedCollection(
         this.#createBaseCollection(this.#length)
            .toCollectionRetriever(), this.#updateChunkSize).withFilter(v => (v % 2 === 0));     
      let expectedRange = [];
      for (let i = 0; i < this.#length; i++) {
         if (i % 2 === 0) {
            expectedRange.push(i);
         }
      }
     
      for (let i = 0; i < expectedRange.length + 1; i++) {
         let actualItem = await filteredCollection.getAsync(i);
         if (actualItem != null) {
            Assert.equals(expectedRange[i], actualItem);
         } else {
            Assert.true(expectedRange.length === i);
         }
      }
      Assert.equals(expectedRange.length, filteredCollection.length);
      Assert.true(filteredCollection.isCachedCompletely);
   }

   async getAsync_reverseFilterOddNumbers_itemsMatch() {
      let filteredCollection = new CachedCollection(
         this.#createBaseCollection(this.#length)
            .toCollectionRetriever(), this.#updateChunkSize).withFilter(v => (v % 2 === 0));
      let expectedRange = [];
      for (let i = 0; i < this.#length; i++) {
         if (i % 2 === 0) {
            expectedRange.push(i);
         }
      }
     
      for (let i = expectedRange.length; i >= 0; i--) {
         let actualItem = await filteredCollection.getAsync(i);
         if (actualItem != null) {
            Assert.equals(expectedRange[i], actualItem);
         } else {
            Assert.true(expectedRange.length === i);
         }
      }
      Assert.equals(expectedRange.length, filteredCollection.length);
      Assert.true(filteredCollection.isCachedCompletely);
   }

   /**
    * @param {number} length 
    * @returns {CachedCollection<number>}
    */
   #createBaseCollection(length) {
      let requestedOffsets = new Set();
      return new CachedCollection((offset, count) => {
         if (!requestedOffsets.has(offset)) {
            requestedOffsets.add(offset);
         } else {
            throw new InvalidOperationError("The same offset was already requested before.");
         }

         let items = [];
         for (let i = 0; i < count; i++) {
            let value = offset + i;
            if (value < length) {
               items.push(value);
            } else {
               break;
            }
         }
         return Promise.resolve(items);
      })
   }

   /**
    * @param {number} length 
    * @returns {CachedCollection<number?>}
    */
   #createBaseCollectionWithNullValues(length) {
      let requestedOffsets = new Set();
      return new CachedCollection((offset, count) => {
         if (!requestedOffsets.has(offset)) {
            requestedOffsets.add(offset);
         } else {
            throw new InvalidOperationError("The same offset was already requested before.");
         }

         let items = [];
         for (let i = 0; i < count; i++) {
            let value = offset + i;
            if (value < length) {
               if (value % 2 === 0) {
                  items.push(value);
               } else {
                  items.push(null);
               }
            } else {
               break;
            }
         }
         return Promise.resolve(items);
      })
   }
}