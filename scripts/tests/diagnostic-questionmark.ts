import { searchTools } from '../../src/config/toolRegistry';

console.log('how to compress pdf?:', searchTools('how to compress pdf?').length);
console.log('compress pdf?:', searchTools('compress pdf?').length);
console.log('sign?:', searchTools('sign?').length);
console.log('crop pdf?:', searchTools('crop pdf?').length);
