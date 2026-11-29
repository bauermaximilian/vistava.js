// SPDX-License-Identifier: GPL-3.0-or-later

import { ArgumentError } from "../Errors/ArgumentError.js";
import { Assert } from "./Assert.js";

export class Version {
   get major() { return this.#major; }
   get minor() { return this.#minor; }
   get patch() { return this.#patch; }

   /** @type {number} */
   #major;
   /** @type {number} */
   #minor;
   /** @type {number} */
   #patch;

   /**
    * 
    * @param {number} major 
    * @param {number} [minor=0]
    * @param {number} [patch=0]
    */
   constructor(major, minor = 0, patch = 0) {
      Assert.numberIntegerPositiveOrZero(major, "major");
      Assert.numberIntegerPositiveOrZero(minor, "minor");
      Assert.numberIntegerPositiveOrZero(patch, "patch");

      this.#major = major;
      this.#minor = minor;
      this.#patch = patch;
   }

   toString(components = 3) {
      Assert.numberIntegerPositive(components, "components");
      components = Math.max(Math.min(3, components), 1);

      let out = this.#major.toString();
      if (components > 1) {
         out += "." + this.#minor.toString();
      }
      if (components > 2) {
         out += "." + this.#patch.toString();
      }

      return out;
   }

   /**
    * @param {string} str 
    * @returns {Version}
    * @throws {ArgumentError}
    */
   static fromString(str) {
      Assert.stringNotEmptyOrWhitespacesOnly(str, "str", true);

      let versionComponents = str.split(".");

      let majorStr = versionComponents[0];
      let minorStr = versionComponents[1];
      let patchStr = versionComponents[2];

      let majorInt = parseInt(majorStr);
      let minorInt = minorStr !== undefined ? parseInt(minorStr) : undefined;
      let patchInt = patchStr !== undefined ? parseInt(patchStr) : undefined;

      if (majorInt?.toString() !== majorStr ||
         minorInt?.toString() !== minorStr ||
         patchInt?.toString() !== patchStr) {
         throw new ArgumentError("One or more components were no valid numbers.");
      }

      return new Version(majorInt, minorInt, patchInt);
   }
}