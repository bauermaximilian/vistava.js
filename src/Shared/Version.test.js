// SPDX-License-Identifier: GPL-3.0-or-later

import { Assert } from "./Assert.js";
import { Version } from "./Version.js";

export class VersionTest {
   construct_validValues_executesProperly() {
      let v1 = new Version(1);
      let v12 = new Version(1, 2);
      let v123 = new Version(1, 2, 3);

      Assert.equals(1, v1.major);
      Assert.equals(0, v1.minor);
      Assert.equals(0, v1.patch);
      Assert.equals(1, v12.major);
      Assert.equals(2, v12.minor);
      Assert.equals(0, v12.patch);
      Assert.equals(1, v123.major);
      Assert.equals(2, v123.minor);
      Assert.equals(3, v123.patch);
   }

   toString_validValues_convertsCorrectly() {
      let v1 = new Version(1);
      let v12 = new Version(1, 2);
      let v123 = new Version(1, 2, 3);
      
      let v1str = v1.toString();
      let v12str = v12.toString();
      let v123str = v123.toString();

      Assert.equals("1.0.0", v1str);
      Assert.equals("1.2.0", v12str);
      Assert.equals("1.2.3", v123str);
   }

   toStringOneComponent_validValues_convertsCorrectly() {
      let v1 = new Version(1);
      let v12 = new Version(1, 2);
      let v123 = new Version(1, 2, 3);
      
      let v1str = v1.toString(1);
      let v12str = v12.toString(1);
      let v123str = v123.toString(1);

      Assert.equals("1", v1str);
      Assert.equals("1", v12str);
      Assert.equals("1", v123str);
   }

   toStringTwoComponents_validValues_convertsCorrectly() {
      let v1 = new Version(1);
      let v12 = new Version(1, 2);
      let v123 = new Version(1, 2, 3);
      
      let v1str = v1.toString(2);
      let v12str = v12.toString(2);
      let v123str = v123.toString(2);

      Assert.equals("1.0", v1str);
      Assert.equals("1.2", v12str);
      Assert.equals("1.2", v123str);
   }

   toStringThreeComponents_validValues_convertsCorrectly() {
      let v1 = new Version(1);
      let v12 = new Version(1, 2);
      let v123 = new Version(1, 2, 3);
      
      let v1str = v1.toString(3);
      let v12str = v12.toString(3);
      let v123str = v123.toString(3);

      Assert.equals("1.0.0", v1str);
      Assert.equals("1.2.0", v12str);
      Assert.equals("1.2.3", v123str);
   }

   fromStringOneComponent_validValues_parsesCorrectly() {
      let v1str = "1";

      let v1 = Version.fromString(v1str);

      Assert.equals(1, v1.major);
      Assert.equals(0, v1.minor);
      Assert.equals(0, v1.patch);
   }

   fromStringTwoComponents_validValues_parsesCorrectly() {
      let v1str = "1.0";
      let v12str = "1.2";

      let v1 = Version.fromString(v1str);
      let v12 = Version.fromString(v12str);

      Assert.equals(1, v1.major);
      Assert.equals(0, v1.minor);
      Assert.equals(0, v1.patch);
      Assert.equals(1, v12.major);
      Assert.equals(2, v12.minor);
      Assert.equals(0, v12.patch);
   }

   fromStringThreeComponents_validValues_parsesCorrectly() {
      let v1str = "1.0.0";
      let v12str = "1.2.0";
      let v123str = "1.2.3";

      let v1 = Version.fromString(v1str);
      let v12 = Version.fromString(v12str);
      let v123 = Version.fromString(v123str);

      Assert.equals(1, v1.major);
      Assert.equals(0, v1.minor);
      Assert.equals(0, v1.patch);
      Assert.equals(1, v12.major);
      Assert.equals(2, v12.minor);
      Assert.equals(0, v12.patch);
      Assert.equals(1, v123.major);
      Assert.equals(2, v123.minor);
      Assert.equals(3, v123.patch);
   }

   isEqual_validValues_comparesCorrectly() {
      Assert.false(new Version(2, 0, 0).isEqual(new Version(0, 0, 0)));
      Assert.false(new Version(2, 0, 0).isEqual(new Version(1, 0, 0)));
      Assert.false(new Version(1, 1, 0).isEqual(new Version(1, 0, 0)));
      Assert.false(new Version(1, 0, 1).isEqual(new Version(1, 0, 0)));
      Assert.false(new Version(1, 2, 3).isEqual(new Version(1, 2, 2)));

      Assert.false(new Version(2, 0, 0).isEqual(new Version(1, 2, 3)));
      Assert.false(new Version(1, 1, 4).isEqual(new Version(1, 2, 3)));
      Assert.false(new Version(1, 0, 4).isEqual(new Version(1, 2, 3)));
      Assert.true(new Version(1, 2, 3).isEqual(new Version(1, 2, 3)));
   }

   isNewer_validValues_comparesCorrectly() {
      Assert.true(new Version(0, 0, 2).isNewer(new Version(0, 0, 1)));
      Assert.true(new Version(1, 0, 0).isNewer(new Version(0, 0, 0)));
      Assert.true(new Version(2, 0, 0).isNewer(new Version(1, 0, 0)));
      Assert.true(new Version(1, 1, 0).isNewer(new Version(1, 0, 0)));
      Assert.true(new Version(1, 0, 1).isNewer(new Version(1, 0, 0)));
      Assert.true(new Version(1, 2, 3).isNewer(new Version(1, 2, 2)));

      Assert.false(new Version(1, 0, 0).isNewer(new Version(1, 2, 3)));
      Assert.false(new Version(1, 1, 4).isNewer(new Version(1, 2, 3)));
      Assert.false(new Version(1, 0, 4).isNewer(new Version(1, 2, 3)));
      Assert.false(new Version(1, 2, 3).isNewer(new Version(1, 2, 3)));
   }

   isNewerOrEqual_validValues_comparesCorrectly() {
      Assert.true(new Version(0, 0, 2).isNewerOrEqual(new Version(0, 0, 1)));
      Assert.true(new Version(1, 0, 0).isNewerOrEqual(new Version(0, 0, 0)));
      Assert.true(new Version(2, 0, 0).isNewerOrEqual(new Version(1, 0, 0)));
      Assert.true(new Version(1, 1, 0).isNewerOrEqual(new Version(1, 0, 0)));
      Assert.true(new Version(1, 0, 1).isNewerOrEqual(new Version(1, 0, 0)));
      Assert.true(new Version(1, 2, 3).isNewerOrEqual(new Version(1, 2, 2)));

      Assert.false(new Version(1, 0, 0).isNewerOrEqual(new Version(1, 2, 3)));
      Assert.false(new Version(1, 1, 4).isNewerOrEqual(new Version(1, 2, 3)));
      Assert.false(new Version(1, 0, 4).isNewerOrEqual(new Version(1, 2, 3)));
      Assert.true(new Version(1, 2, 3).isNewerOrEqual(new Version(1, 2, 3)));
   }
}