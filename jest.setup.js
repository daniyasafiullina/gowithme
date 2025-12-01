 
const { TextEncoder, TextDecoder } = require("util");
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;
 
require("whatwg-fetch");

 
require("@testing-library/jest-dom");