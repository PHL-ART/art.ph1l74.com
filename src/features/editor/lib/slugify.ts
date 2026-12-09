const cyrillic = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'
const latin = ['a', 'b', 'v', 'g', 'd', 'e', 'yo', 'zh', 'z', 'i', 'y', 'k', 'l', 'm', 'n', 'o', 'p', 'r', 's', 't', 'u', 'f', 'kh', 'ts', 'ch', 'sh', 'shch', '', 'y', '', 'e', 'yu', 'ya']

export function slugify(title: string): string {
  return title.toLowerCase()
    .replace(/[а-яё]/g, letter => latin[cyrillic.indexOf(letter)])
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}
