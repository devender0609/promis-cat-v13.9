export const metadata = { title: "PROMIS CAT", description: "Texas Spine and Scoliosis, Austin TX" };
import "./globals.css";
export default function RootLayout({ children }) { return (<html lang="en"><body>

      <header style={{display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 20px', backgroundColor: 'white', borderBottom: '1px solid #eee'}}>
        <img src="/logo_new.png" alt="Clinic Logo" style={{height: '40px'}} />
      </header>
    
{children}</body></html>); }
