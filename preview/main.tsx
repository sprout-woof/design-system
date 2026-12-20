import React from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '../src';
import '../src/styles.css';

createRoot(document.getElementById('root')!).render(
  <main style={{ padding: 48, fontFamily: 'Inter, sans-serif' }}>
    <h1>Button/Primary</h1>
    <Button onClick={() => window.alert('Button clicked')}>Button</Button>
  </main>
);
