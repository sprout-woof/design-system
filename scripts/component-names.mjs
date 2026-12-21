export function reactName(figmaName) {
  if (!/^[A-Z][A-Za-z0-9]*(?:\/[A-Z][A-Za-z0-9]*)*$/.test(figmaName)) {
    throw new Error(`Invalid Figma component name "${figmaName}". Use PascalCase segments such as Button/Primary.`);
  }
  return figmaName.replaceAll('/', '');
}
