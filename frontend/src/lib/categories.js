export const categories = ['Gaming Mice', 'Keyboards', 'Mousepads', 'Mouse Accessories', 'Headsets', 'Ergonomic Chairs', 'Laptops'];
const aliases = [
  ['chuột', 'chuột gaming', 'chuột chơi game'], ['bàn phím', 'bàn phím cơ'], ['lót chuột', 'bàn di chuột'],
  ['phụ kiện chuột'], ['tai nghe', 'tai nghe gaming'], ['ghế', 'ghế công thái học'], ['máy tính xách tay', 'laptop'],
];
const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('đ', 'd').toLowerCase().trim();
export function categoryForSearch(term) {
  const key = normalize(term);
  return categories.find((name, i) => [name, ...aliases[i]].some(label => normalize(label) === key));
}
