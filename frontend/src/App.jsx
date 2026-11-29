import { useEffect, useState } from "react";
import ItemsPage from "./ItemsPage.jsx";
import ReportPage from "./ReportPage.jsx";
import Stage3Page from "./Stage3Page.jsx";
import "./App.css";

export default function App() {
  const [page, setPage] = useState("items");
  const [mongo, setMongo] = useState("checking…");

  useEffect(() => {
    fetch("/api/hello")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "not connected");
        setMongo(data.mongo || "not connected");
      })
      .catch(() => setMongo("not connected"));
  }, []);

  return (
    <main className="shell">
      <header className="top">
        <div>
          <p className="eyebrow">CS348 · Stage 3 · MERN</p>
          <h1>Fridge Claim</h1>
        </div>
        <p className="mongo">MongoDB: {mongo}</p>
      </header>

      <nav className="tabs">
        <button
          className={page === "items" ? "active" : ""}
          onClick={() => setPage("items")}
          type="button"
        >
          Fridge
        </button>
        <button
          className={page === "report" ? "active" : ""}
          onClick={() => setPage("report")}
          type="button"
        >
          Report
        </button>
        <button
          className={page === "stage3" ? "active" : ""}
          onClick={() => setPage("stage3")}
          type="button"
        >
          Stage 3
        </button>
      </nav>

      {page === "items" ? <ItemsPage /> : page === "report" ? <ReportPage /> : <Stage3Page />}
    </main>
  );
}
