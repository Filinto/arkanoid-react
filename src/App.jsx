import React from 'react';
import Game from './components/Game.jsx';

export default function App() {
  return (
    <div className="app">
      <h1>ARKANOID</h1>
      <p className="hint">
        Move: mouse or ← / → &nbsp;·&nbsp; Launch: click / Space &nbsp;·&nbsp; Catch power-ups
      </p>
      <Game />
    </div>
  );
}
