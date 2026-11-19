/* testpimp.js - test named program implementations */
/* globals cpcBasic */

"use strict";

cpcBasic.addItem("", {
	defaultImplementation: "extended",
	implementations: [
		{
			id: "extended",
			title: "Extended",
			source: function () { /*
REM testpimp - Test Program Implementations
PRINT "Extended implementation"
PRINT "This program has multiple implementations."
*/ }
		},
		{
			id: "compact",
			title: "Compact",
			source: function () { /*
REM testpimp - Test Program Implementations
PRINT "Compact implementation"
*/ }
		}
	]
});
