// SPDX-License-Identifier: GPL-3.0-or-later

import { Assert } from "./Assert.js";
import { CachedCollection } from "./CachedCollection.js";
import { InvalidOperationError } from "../Errors/InvalidOperationError.js";

export class CachedCollectionTests {
   #length = 100;
   #updateChunkSize = 20;

   constructor_testCollectionRetriever_executesProperly() {
      let query = "test";
      let collection = new CachedCollection(this.#createCollectionRetriever(query), this.#updateChunkSize);

      Assert.defined(collection);
      Assert.equals(null, collection.length);
   }

   async getAsync_incrementingIndexInsideCollectionRange_returnsValidValues() {
      let query = "test";
      let collection = new CachedCollection(this.#createCollectionRetriever(query), this.#updateChunkSize);

      for (let index = 0; index < this.#length; index++) {
         let expectedValue = this.#buildCollectionValue(query, index);
         let actualValue = await collection.getAsync(index);
         Assert.equals(expectedValue, actualValue);
      }
      await collection.getAsync(this.#length);

      Assert.equals(this.#length, collection.length);
   }

   async getAsync_incrementingIndexInsideHalfCollectionRange_returnsValidValues() {
      let query = "test";
      let collection = new CachedCollection(this.#createCollectionRetriever(query), this.#updateChunkSize);

      for (let index = 0; index < this.#length / 2; index++) {
         let expectedValue = this.#buildCollectionValue(query, index);
         let actualValue = await collection.getAsync(index);
         Assert.equals(expectedValue, actualValue);
      }

      // As the collection wasn't "fully" requested (only the first chunk), the collection length is unknown.
      Assert.equals(null, collection.length);
   }

   async getAsync_decrementingIndexInsideCollectionRange_returnsValidValues() {
      let query = "test";
      let collection = new CachedCollection(this.#createCollectionRetriever(query), this.#updateChunkSize);

      for (let index = this.#length; index >= 0; index--) {
         let expectedValue = index === this.#length ? null : this.#buildCollectionValue(query, index);
         let actualValue = await collection.getAsync(index);
         Assert.equals(expectedValue, actualValue);
      }

      Assert.equals(this.#length, collection.length);
   }

   async getAsync_randomInsideCollectionRange_returnsValidValues() {
      let query = "test";
      let collection = new CachedCollection(this.#createCollectionRetriever(query), this.#updateChunkSize);
      // Randomly sorted array of all indices between 0-49.
      let indices = Array.from({ length: this.#length }, (value, index) => index)
         .map(value => ({ value, sort: Math.random() }))
         .sort((a, b) => a.sort - b.sort)
         .map(({ value }) => value);

      for (let index of indices) {
         let expectedValue = this.#buildCollectionValue(query, index);
         let actualValue = await collection.getAsync(index);
         Assert.equals(expectedValue, actualValue);
      }
      await collection.getAsync(this.#length);

      Assert.equals(this.#length, collection.length);
   }

   async getAsync_incrementingIndexInsideCollectionRangeRequestParallel_returnsValidValues() {
      let query = "test";
      let collection = new CachedCollection(this.#createCollectionRetriever(query), this.#updateChunkSize);

      let expectedValues = [];
      let promises = [];
      for (let index = 0; index < this.#length; index++) {
         expectedValues[index] = this.#buildCollectionValue(query, index);
         promises[index] = collection.getAsync(index);
      }
      
      await Promise.all(promises);
      await collection.getAsync(this.#length);

      for (let i = 0; i < expectedValues.length; i++) {
         let expectedValue = expectedValues[i];
         let actualValue = await promises[i];
         Assert.equals(expectedValue, actualValue);
      }

      Assert.equals(this.#length, collection.length);
   }

   async getAsync_outOfRangeOrInvalidIndices_returnsNull() {
      let query = "test";
      let collection = new CachedCollection(this.#createCollectionRetriever(query), this.#updateChunkSize);

      Assert.equals(null, await collection.getAsync(-1));
      Assert.equals(null, await collection.getAsync(this.#length + 1));
      Assert.equals(null, await collection.getAsync(this.#length - 4.2));
      Assert.equals(null, await collection.getAsync(NaN));
      Assert.equals(null, await collection.getAsync(1/0));
   }

   async getRangeAsync_fullRangeRequest_returnsValidValues() {
      let query = "test";
      let collection = new CachedCollection(this.#createCollectionRetriever(query), this.#updateChunkSize);

      let range = await collection.getRangeAsync(0, this.#length);

      for (let index = 0; index < this.#length; index++) {
         let expectedValue = this.#buildCollectionValue(query, index);
         let actualValue = range[index];
         Assert.equals(expectedValue, actualValue);
      }
   }

   async getRangeAsync_preloadRequest_hasValidLength() {
      let query = "test";
      let collection = new CachedCollection(this.#createCollectionRetriever(query), this.#updateChunkSize);

      let preloadCompleted = await collection.preloadAsync(this.#length - this.#updateChunkSize - 1);
      
      Assert.equals(false, preloadCompleted);
      Assert.equals(null, collection.length);

      preloadCompleted = await collection.preloadAsync();
      
      Assert.equals(true, preloadCompleted);
      Assert.equals(this.#length, collection.length);
   }

   /**
    * @param {string} query 
    * @returns {import("./CachedCollection.js").CollectionRetriever<string>}
    */
   #createCollectionRetriever(query = "test") {
      let requestedOffsets = new Set();
      return async (/** @type {number} */ offset, /** @type {number} */ count) => {
         if (!requestedOffsets.has(offset)) {
            requestedOffsets.add(offset);
         } else {
            throw new InvalidOperationError("The same offset was already requested before.");
         }

         let data = [];
         for (let i = 0; i < count; i++) {
            let index = offset + i;
            if (index < this.#length) {
               data[i] = this.#buildCollectionValue(query ?? "NULL", index);
            }
         }
         return data;
      };
   }

   /**
    * @param {string} query 
    * @param {number} index 
    * @returns {string}
    */
   #buildCollectionValue(query, index) {
      return `${query} #${index}`;
   }
}
