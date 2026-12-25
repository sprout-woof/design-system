import { useState } from 'react';
import { ButtonPrimary } from '../examples/figma/test/o87CApWHofYXTisObUnH6X/Sample/ButtonPrimary';
import { ButtonSecondary } from '../examples/figma/test/o87CApWHofYXTisObUnH6X/Sample/ButtonSecondary';
import { TextInputDefault } from '../examples/figma/test/o87CApWHofYXTisObUnH6X/Sample/TextInputDefault';
import './chat-input.css';

/** Pictures for the guide about composed components, made of the generated samples. This is not a component to use. */
type Props = {
  /** How far the guide got: the instances are placed, then their texts and sizes are changed. */
  step?: 'placed' | 'done';
  /** Whether the Field layer of the input fills its parent. */
  fill?: boolean;
  attach?: boolean;
  width?: number;
  onSend?: (text: string) => void;
};

const small = { width: 72, height: 44, flex: 'none' };

export function ChatInput({ step = 'done', fill = true, attach = false, width = 360, onSend }: Props) {
  const [text, setText] = useState('');
  const done = step === 'done';
  return (
    <form className="chat-input" style={{ width }} onSubmit={(event) => { event.preventDefault(); if (text.trim()) onSend?.(text.trim()); setText(''); }}>
      {attach && <ButtonSecondary style={{ ...small, paddingLeft: 0 }}>첨부</ButtonSecondary>}
      <TextInputDefault
        {...(done ? { label: '메시지', placeholder: '메시지 입력' } : {})}
        labelStyle={done ? { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' } : undefined}
        fieldStyle={fill ? { width: '100%' } : undefined}
        style={{ flex: '1 1 0', minWidth: 0, width: 'auto' }}
        value={text} onChange={(event) => setText(event.target.value)}
      />
      <ButtonPrimary type="submit" style={done ? small : { flex: 'none' }}>{done ? '보내기' : 'Button'}</ButtonPrimary>
    </form>
  );
}

/** The chat input at the bottom of a phone, where a message can really be sent. */
export function ChatScreen() {
  const [messages, setMessages] = useState<string[]>([]);
  return (
    <div className="chat-screen">
      <p className="chat-title">채팅</p>
      <div className="chat-messages" role="log" aria-label="대화">
        <p>안녕하세요! 오늘은 어떤 하루였나요?</p>
        {messages.map((message, index) => <p key={index} data-mine>{message}</p>)}
      </div>
      <ChatInput width={320} onSend={(message) => setMessages([...messages, message])} />
    </div>
  );
}
