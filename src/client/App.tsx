import { useEffect, useState } from "react";
import { Route, Routes } from "react-router";

export function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-3 text-lg font-semibold">Lenslink</header>
      <main className="mx-auto max-w-4xl p-4">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </div>
  );
}

function Home() {
  const [status, setStatus] = useState("checking…");

  useEffect(() => {
    fetch("/api/health")
      .then((res) => setStatus(res.ok ? "online" : "unavailable"))
      .catch(() => setStatus("unavailable"));
  }, []);

  return <p>API status: {status}</p>;
}
