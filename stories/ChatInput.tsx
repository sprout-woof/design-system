import { type FormEvent, useState } from 'react';
import { ButtonPrimary } from '../examples/figma/test/o87CApWHofYXTisObUnH6X/Sample/ButtonPrimary';
import { ButtonSecondary } from '../examples/figma/test/o87CApWHofYXTisObUnH6X/Sample/ButtonSecondary';
import { ChatInputDefault } from '../examples/figma/test/o87CApWHofYXTisObUnH6X/Sample/ChatInputDefault';
import { TextInputDefault } from '../examples/figma/test/o87CApWHofYXTisObUnH6X/Sample/TextInputDefault';
import './chat-input.css';

const small = { width: 72, height: 44, flex: 'none' };
const hidden = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' } as const;

/** Pictures of steps and mistakes that Figma has no sample of, made of the generated samples. This is not a component to use. */
export function ChatInputDraft({ step }: { step: 'fixed' | 'placed' | 'attach' }) {
  const placed = step === 'placed';
  return (
    <div className="chat-input">
      {step === 'attach' && <ButtonSecondary style={{ ...small, paddingLeft: 0 }}>첨부</ButtonSecondary>}
      <TextInputDefault
        {...(placed ? {} : { label: '메시지', placeholder: '메시지 입력', labelStyle: hidden })}
        fieldStyle={step === 'fixed' ? { alignSelf: 'auto', width: 260 } : undefined}
        style={{ flex: '1 1 0', minWidth: 0, width: 'auto' }}
      />
      <ButtonPrimary style={placed ? { flex: 'none' } : small}>{placed ? 'Button' : '보내기'}</ButtonPrimary>
    </div>
  );
}

/** The generated chat input at the bottom of a phone, where a message can really be sent. */
export function ChatScreen() {
  const [text, setText] = useState('');
  const [messages, setMessages] = useState<string[]>([]);
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (text.trim()) setMessages([...messages, text.trim()]);
    setText('');
    event.currentTarget.reset();
  };
  return (
    <div className="chat-screen">
      <p className="chat-title">채팅</p>
      <div className="chat-messages" role="log" aria-label="대화">
        <p>안녕하세요! 오늘은 어떤 하루였나요?</p>
        {messages.map((message, index) => <p key={index} data-mine>{message}</p>)}
      </div>
      <form onSubmit={send}>
        <ChatInputDefault style={{ width: '100%' }} onTextInputChange={(event) => setText(event.target.value)} onButtonClick={(event) => event.currentTarget.form?.requestSubmit()} />
      </form>
    </div>
  );
}
