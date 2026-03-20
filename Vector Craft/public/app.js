import React from "react";
import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";

// Redirect component to the plain HTML version
const RedirectToHTML = () => {
  React.useEffect(() => {
    window.location.href = '/index.html';
  }, []);
  
  return (
    <div style={{ 
      display: 'flex', 
      justifyContent: 'center', 
      alignItems: 'center', 
      height: '100vh',
      background: 'linear-gradient(135deg, #f8faff 0%, #e6f2ff 50%, #dde7f7 100%)'
    }}>
      <div style={{ textAlign: 'center' }}>
        <h2 style={{ color: '#6366f1', marginBottom: '1rem' }}>Redirecting to VectorCraft...</h2>
        <p style={{ color: '#64748b' }}>If you're not redirected automatically, <a href="/index.html" style={{ color: '#6366f1' }}>click here</a></p>
      </div>
    </div>
  );
};

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RedirectToHTML />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;