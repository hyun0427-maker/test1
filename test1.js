
const bcrypt = require('bcrypt');

console.log('hello, world\n');

const a = ['teemo', 'jinx', 'jax'];

a.forEach((item) => {
    console.log('item : ', item);
})

async function main() {
  const plain = '12345678';   // 해시 만들 비밀번호
  const hash = await bcrypt.hash(plain, 10);
  console.log('hash:', hash);
}

main().catch(console.error);