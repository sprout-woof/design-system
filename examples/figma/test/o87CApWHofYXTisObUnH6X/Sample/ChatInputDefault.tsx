import type { ComponentProps, ReactNode } from 'react';
import { TextInputDefault } from './TextInputDefault';
import { ButtonPrimary } from './ButtonPrimary';
import './ChatInputDefault.css';

export type ChatInputDefaultProps = Omit<ComponentProps<'div'>, 'children' | 'placeholder' | 'button' | 'onTextInputChange' | 'onButtonClick'> & { placeholder?: string; button?: ReactNode; onTextInputChange?: ComponentProps<typeof TextInputDefault>['onChange']; onButtonClick?: ComponentProps<typeof ButtonPrimary>['onClick'] };

/** Generated from Figma node 105:88. Source: https://www.figma.com/design/o87CApWHofYXTisObUnH6X/?node-id=105-88. */
export function ChatInputDefault({ className, placeholder = "메시지 입력", button = "보내기", onTextInputChange, onButtonClick, ...props }: ChatInputDefaultProps) {
  return (
    <div {...props} className={"figma-test__sample__chat-input-default" + (className ? ' ' + className : '')}><TextInputDefault label={"메시지"} placeholder={placeholder} labelStyle={{"position":"absolute","width":"1px","height":"1px","overflow":"hidden","clipPath":"inset(50%)","whiteSpace":"nowrap"}} style={{"flex":"1 1 0","minWidth":"0","width":"auto"}} onChange={onTextInputChange} />
    <ButtonPrimary style={{"width":"72px","height":"44px"}} onClick={onButtonClick}>{button}</ButtonPrimary></div>
  );
}
