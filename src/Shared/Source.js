// SPDX-License-Identifier: GPL-3.0-or-later

import { AbstractMemberNotImplementedError } from "../Errors/AbstractMemberNotImplementedError.js";
import { InvalidOperationError } from "../Errors/InvalidOperationError.js";
import { Version } from "./Version.js";

/** 
 * @template [TConfig = SourceConfiguration]
 * @typedef {(configuration:TConfig)=>Source} SourceConstructor 
 */

/**
 * Defines a simple configuration object with properties that are used to control the behaviour
 * of the source instance.
 * @typedef {{name:string|undefined}} SourceConfiguration
 */

/**
 * @typedef {object} SourceHostAppInfo
 * @property {string} hostAppName The name of the application hosting the {@link Source}.
 * @property {Version} hostAppVersion The version of the application hosting the {@link Source}.
 * @property {string?} hostAppApiUrl The root URL of the API of the application hosting the 
 * {@link Source}, if accessible and available.
 */

/**
 * Provides the base class from which all content sources for the application are derived from.
 * Also see {@link SourceSegmented} for a derived abstract class with functionality for pagination.
 * @abstract Must override the {@link createCollectionRetriever} method. May override the 
 * {@link name} property getter.
 * @template {SourceConfiguration} TConfig The type of configuration used for this {@link Source}.
 * @template {object} TValue The type of value provided by this {@link Source}.
 */
export class Source {
   /** 
    * @template T
    * @typedef {import("./CachedCollection.js").CollectionRetriever<T>} CollectionRetriever<T>
    */

   /** @type {TConfig?} */
   #configuration = null;
   /** @type {SourceHostAppInfo} */
   #hostAppInfo;

   /** 
    * Gets the name of the current instance.
    * By default, this is either the value of {@link SourceConfiguration.name} or the class name.
    * @type {string} 
    */
   get name() {
      let name = this.#configuration?.name?.toString().trim();
      if (name == null || name.length === 0) {
         name = this.constructor.name;
      }
      return name;
   }

   /** 
    * Gets the configuration of the current instance, which was provided during instantiation,
    * or null if no valid object was provided.
    */
   get configuration() { return this.#configuration; }

   /**
    * Gets the information about the source host application (including its name and version)
    * that instantiated this {@link Source} instance.
    * @protected
    */
   get hostAppInfo() { return this.#hostAppInfo; }

   /**
    * @param {TConfig} configuration Defines the configuration object for the source, which will be 
    * made accessible over the {@link configuration} getter (if the value is not undefined, not null 
    * and of type "object").
    * @param {SourceHostAppInfo} hostAppInfo An object provided by the source host, which can be 
    * used by the source to identify the application and its version that created this 
    * {@link Source} instance.
    */
   constructor(configuration, hostAppInfo) {
      if (hostAppInfo == null || typeof (hostAppInfo) !== "object") {
         throw new InvalidOperationError("This source is incompatible with the current application " +
            "or its version - please update the application and try again.");
      }
      this.#hostAppInfo = Object.freeze(hostAppInfo);

      if (configuration != null && typeof (configuration) === "object") {
         this.#configuration = configuration;
      }
   }

   /** 
    * Creates a new {@link CollectionRetriever} instance for a specific {@link query}.
    * Must be overridden.
    * @param {string} query 
    * @returns {CollectionRetriever<TValue>}
    * @abstract
    */
   createCollectionRetriever(query) {
      throw new AbstractMemberNotImplementedError();
   }

   /**
    * An utility method that creates a new {@link CollectionRetriever<object>} from an array.
    * @template T
    * @param {T[]} sourceArray 
    * @returns CollectionRetriever<T>
    */
   static createArrayCollectionRetriever(sourceArray) {
      return (/** @type {number} */ offset, /** @type {number} */ count) => {
         let target = [];
         for (let i = 0; i < count; i++) {
            let iSource = offset + i;
            if (iSource < sourceArray.length && iSource >= 0) {
               target.push(sourceArray[iSource]);
            } else {
               break;
            }
         }
         return Promise.resolve(target);
      }
   }
}