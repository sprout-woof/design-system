// Figma REST node fields -> CSS properties/values used by this converter.
export const LAYOUT_DIRECTIONS = Object.freeze({
  HORIZONTAL: 'row',
  VERTICAL: 'column',
});

export const PRIMARY_AXIS_ALIGNMENT = Object.freeze({
  MIN: 'flex-start',
  CENTER: 'center',
  MAX: 'flex-end',
  SPACE_BETWEEN: 'space-between',
  SPACE_EVENLY: 'space-evenly',
  SPACE_AROUND: 'space-around',
});

export const COUNTER_AXIS_ALIGNMENT = Object.freeze({
  MIN: 'flex-start',
  CENTER: 'center',
  MAX: 'flex-end',
  BASELINE: 'baseline',
});

export const SPACING_PROPERTIES = Object.freeze({
  itemSpacing: 'gap',
  paddingTop: 'padding-top',
  paddingRight: 'padding-right',
  paddingBottom: 'padding-bottom',
  paddingLeft: 'padding-left',
});

export const FILL_COLOR_PROPERTIES = Object.freeze({
  TEXT: 'color',
  OTHER: 'background-color',
});

export const TEXT_STYLE_PROPERTIES = Object.freeze({
  fontSize: 'font-size',
  fontWeight: 'font-weight',
  lineHeightPx: 'line-height',
  letterSpacing: 'letter-spacing',
});

// LEFT is what browsers do.
export const TEXT_ALIGNMENT = Object.freeze({ CENTER: 'center', RIGHT: 'right', JUSTIFIED: 'justify' });
export const TEXT_CASE = Object.freeze({ UPPER: 'uppercase', LOWER: 'lowercase', TITLE: 'capitalize' });
export const TEXT_DECORATION = Object.freeze({ UNDERLINE: 'underline', STRIKETHROUGH: 'line-through' });

// Drawn from paths, which the converter does not read.
export const SHAPE_TYPES = Object.freeze(['VECTOR', 'BOOLEAN_OPERATION', 'STAR', 'LINE', 'REGULAR_POLYGON']);

export const ROOT_NODE_TYPES = Object.freeze(['COMPONENT', 'FRAME', 'INSTANCE']);
