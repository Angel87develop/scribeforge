import { createRoot } from "react-dom/client";
import App from "./app/App";
import { TitleBar } from "./app/TitleBar";
import { PreferencesProvider } from "./features/preferences/preferences";
import "./shared/styles/global.css";

const container = document.getElementById("root");
if (!container) {
    throw new Error("Root container #root not found");
}
createRoot(container).render(
    <PreferencesProvider>
        <div className="app-frame">
            <TitleBar />
            <div className="app-content">
                <App />
            </div>
        </div>
    </PreferencesProvider>,
);
