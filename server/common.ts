export class Problem extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export const denied = () => new Problem(403, 'forbidden', 'Проверьте адрес сайта и источник запроса.');
export const missing = () => new Problem(404, 'missing', 'Материал не найден. Проверьте ссылку.');
export const invalid = () => new Problem(400, 'invalid', 'Проверьте заполненные поля.');
