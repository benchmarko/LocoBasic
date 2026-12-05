/* testpimp.js - test named program implementations */
/* globals cpcBasic */

"use strict";

cpcBasic.addItem("", {
    defaultImplementation: "extended",
    implementations: [
        { id: "extended", title: "Extended", source: `
REM testpimp - Test Program Implementations (extended)
PRINT "Extended implementation"
PRINT "This program has multiple implementations."
` },
        { id: "compact", title: "Compact", source: `
REM testpimp - Test Program Implementations (compact)
PRINT "Compact implementation"
` }
    ]
});
