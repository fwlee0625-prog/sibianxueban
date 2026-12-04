import { App } from './app.mjs';
import { ReactDOM, jsxRuntime } from './vendor/react.mjs';
ReactDOM.createRoot(document.getElementById('root')).render(
  jsxRuntime.jsx(App, {}),
);
