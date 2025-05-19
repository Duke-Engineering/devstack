import { BrowserRouter, Route, Routes } from "react-router-dom";
import ServiceList from "./app/service-list";
import LogView from "./app/log-view";
import ConfigEditor from "./app/config-editor";
import Sidebar from "./components/sidebar";

function App() {
  return (
    <BrowserRouter>
      <Sidebar />

      <main className="py-10 lg:pl-72">
        <div className="px-4 sm:px-6 lg:px-8">
          <Routes>
            <Route path="/" element={<ServiceList />} />
            <Route path="/logs" element={<LogView />} />
            <Route path="/config" element={<ConfigEditor />} />
          </Routes>
        </div>
      </main>
    </BrowserRouter>
  );
}

export default App;
