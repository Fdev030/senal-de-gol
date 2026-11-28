// Señal de Gol — Punto de entrada.
import {h} from './config.js';
import {App} from './app.js';
import './actualizacion.js';

ReactDOM.createRoot(document.getElementById('root')).render(h(React.StrictMode,null,h(App,null)));
