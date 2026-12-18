// The root build compiles Express and its routes before Vercel bundles the function.
module.exports = require("../server/dist/index.js");
