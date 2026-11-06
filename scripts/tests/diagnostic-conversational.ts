import { searchTools } from '../../src/config/toolRegistry';

console.log('where to compress pdf:', searchTools('where to compress pdf').length);
console.log('please compress pdf:', searchTools('please compress pdf').length);
console.log('help me compress pdf:', searchTools('help me compress pdf').length);
console.log('how to compress pdf:', searchTools('how to compress pdf').length);
