import { useEffect, useState } from "react";

function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch("/api/hello")
      .then((res) => res.json())
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return <p>Could not reach the backend: {error}</p>;
  }

  if (!data) {
    return <p>Loading...</p>;
  }

  return (
    <div>
      <h1>{data.message}</h1>
      <p>Stack: {data.stack}</p>
      <p>MongoDB: {data.mongo}</p>
    </div>
  );
}

export default App;
