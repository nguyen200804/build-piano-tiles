// Các loại nốt (tile). `prefix` là số đứng trước nhóm trong JSON game: 5<...>, 6<...>, 7<...>, 8<...>
const Tiles = {
  normal:      { label: 'Thường (xanh dương)',     prefix: null, white: '#00DFED', black: '#00B3BF' },
  double:      { label: 'Double tiles (xanh lá) 5<>', prefix: 5,    white: '#22C55E', black: '#15803D' },
  long:        { label: 'Long tiles (tím) 6<>',     prefix: 6,    white: '#A855F7', black: '#7E22CE' },
  slideRed:    { label: 'Slide tiles (đỏ) 7<>',     prefix: 7,    white: '#EF4444', black: '#B91C1C' },
  slideOrange: { label: 'Slide tiles (cam) 8<>',    prefix: 8,    white: '#F97316', black: '#C2410C' },
};
const tileColor = (type, black) => {
  const t = Tiles[type] || Tiles.normal;
  return black ? t.black : t.white;
};
