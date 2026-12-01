// SPDX-License-Identifier: GPL-3.0-or-later

import { Assert } from "./Assert.js";
import { SourceSegmented, SourceSegmentedContentRetriever } from "./SourceSegmented.js";
import { Version } from "./Version.js";

export class SourceSegmentedTests {
   #configuration = { name: "name" };
   #hostAppInfo = {
      hostAppName: "Vistava",
      hostAppVersion: new Version(1, 0, 0),
      hostAppProperties: {}
   };

   constructor_execute_initializesProperly() {
      let source = this.#createSource();

      Assert.equals(this.#configuration.name, source.configuration.name);
      Assert.equals(this.#configuration.name, source.name);
   }

   async createCollectionRetriever_execute_returnsValidInstance() {
      let source = this.#createSource();
      let query = "test";
      let retriever = source.createCollectionRetriever(query);

      Assert.function(retriever, "retriever");
   }

   async createCollectionRetriever_retrieveAllItems_itemsMatch() {
      let source = this.#createSource();
      let query = "test";
      let retriever = source.createCollectionRetriever(query);
      let expectedLength = TestContentRetriever.allItemsFiltered.length;

      let actualItems = await retriever(0, TestContentRetriever.totalLength);

      Assert.equals(expectedLength, actualItems.length);
      Assert.equivalent(TestContentRetriever.allItemsFiltered, actualItems);
   }

   async createCollectionRetriever_retrieveAllItemsIndividually_itemsMatch() {
      let source = this.#createSource();
      let query = "test";
      let retriever = source.createCollectionRetriever(query);

      for (let i = 0; i < TestContentRetriever.totalLength; i++) {
         let expectedQueryTarget = TestContentRetriever.allItemsFiltered[i]?.queryTarget;
         let actualItem = (await retriever(i, 1))[0];
         let actualQueryTarget = actualItem?.queryTarget;
         Assert.equals(expectedQueryTarget, actualQueryTarget);
      }
   }

   async createCollectionRetriever_retrieveItemsInSegments_itemsMatch() {
      let source = this.#createSource();
      let query = "test";
      let retriever = source.createCollectionRetriever(query);
      let segmentLength = 10;
      let expectedLength = TestContentRetriever.allItemsFiltered.length;

      let i = 0;
      while (true) {
         let actualItems = await retriever(i, segmentLength);
         for (let j = 0; j < segmentLength; j++) {
            let expectedQueryTarget = TestContentRetriever.allItemsFiltered[i + j]?.queryTarget;
            let actualQueryTarget = actualItems[j]?.queryTarget;
            Assert.equals(expectedQueryTarget, actualQueryTarget);
         }

         i += segmentLength;
         if (i > expectedLength) {
            break;
         }
      }
   }

   #createSource() {
      return new TestSourceSegmented(this.#configuration, this.#hostAppInfo);
   }
}

class TestSourceSegmented extends SourceSegmented {
   createContentRetriever(query) {
      return new TestContentRetriever(query);
   }
}

/**
 * @extends {SourceSegmentedContentRetriever<TileValueInitializer?>}
 */
class TestContentRetriever extends SourceSegmentedContentRetriever {
   get pageLength() { return 100; }

   static get globalIndexModuloNull() { return 8; }
   static get nullItemsCount() { return Math.floor(this.totalLength / this.globalIndexModuloNull); }
   static get totalLength() { return 456; }
   static get defaultQuery() { return "test"; }
   static get allItems() { return this.#allItems; }
   static get allItemsFiltered() { return this.#allItemsFiltered; }

   static #allItems = this.#getAllItems(this.defaultQuery, true);
   static #allItemsFiltered = this.#getAllItems(this.defaultQuery, false);

   /**
    * @typedef {import("../Components/TileGrid/Shared/TileValue.js")
    * .TileValueInitializer} TileValueInitializer
    */

   /**
    * @override
    * @param {number} page
    * @returns {Promise<(TileValueInitializer|null)[]>}
    */
   async getPageTilesAsync(page) {
      /** @type {(TileValueInitializer|null)[]} */
      let tiles = [];

      for (let i = 0; i < this.pageLength; i++) {
         let globalIndex = page * this.pageLength + i;
         tiles.push(TestContentRetriever.#allItems[globalIndex]);
      }

      return tiles;
   }

   /**
    * @param {string} query
    * @param {boolean} includeNull 
    */
   static #getAllItems(query, includeNull) {
      let items = [];
      for (let i = 0; i < this.totalLength; i++) {
         if ((i % this.globalIndexModuloNull) === 0) {
            if (includeNull) {
               items.push(null);
            }
         } else if (i < this.totalLength) {
            items.push({
               label: query,
               queryTarget: `${i}`
            });
         }
      }
      return items;
   }
}