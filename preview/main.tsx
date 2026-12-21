import React from 'react';
import { createRoot } from 'react-dom/client';
import { ButtonPrimary } from '../generated/ButtonPrimary';
import { ButtonSecondary } from '../generated/ButtonSecondary';

createRoot(document.getElementById('root')!).render(
  <main style={{ padding: 48, fontFamily: 'Inter, sans-serif' }}>
    <h1>Button/Primary</h1>
    <ButtonPrimary />
    <h1>Button/Secondary</h1>
    <ButtonSecondary />
  </main>
);
