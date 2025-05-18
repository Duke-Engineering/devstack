import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import "./App.css";
import ServiceList from "./app/service-list";
import LogView from "./app/log-view";
import ConfigEditor from "./app/config-editor";

function App() {
  return (
    <div className="app">
      <BrowserRouter>
        <header className="app-header">
          <h1>Local Microservice Tester</h1>
          <nav>
            <ul>
              <li>
                <Link to="/">Services</Link>
              </li>
              <li>
                <Link to="/logs">Logs</Link>
              </li>
              <li>
                <Link to="/config">Config</Link>
              </li>
            </ul>
          </nav>
        </header>
        <main className="app-main">
          <Routes>
            <Route path="/" element={<ServiceList />} />
            <Route path="/logs" element={<LogView />} />
            <Route path="/config" element={<ConfigEditor />} />
          </Routes>
        </main>
      </BrowserRouter>
    </div>
  );
}

export default App;
