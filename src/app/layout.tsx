'use client';
import './App.scss';
import { useEffect, useRef } from 'react';
import {
  CHROME_ACCOUNT_DROPDOWN_SCRIPT,
  CHROME_ELEMENT_MODULES,
  CHROME_FOOTER_PATH,
  CHROME_FOOTER_SSI_INCLUDE,
  CHROME_HEADER_PATH,
  CHROME_HEADER_SSI_INCLUDE,
  CHROME_NAV_LIGHTDOM_STYLESHEET,
  scopeNavSearchToApiCatalog,
  setChromeHtml,
} from '../utils/Chrome';

const analyticsInclude = `
      (function () {
        let env = location.origin === "https://developers.redhat.com" ? 'production' : 'staging'
        let scriptSrc;
        switch (env) {
          case "production":
            scriptSrc = "https://www.redhat.com/ma/dpal.js";
            break;
          case "staging":
            scriptSrc = "https://www.redhat.com/ma/dpal-staging.js";
            console.log("Stagin env enabled");
            break;
          default:
            // If the environment isn't production or staging, don't add the scripts
            return;
        }

        const dpalHeader = document.createElement('script');
        dpalHeader.id = 'dpal';
        dpalHeader.type = 'text/javascript';
        dpalHeader.src = scriptSrc;
        document.head.appendChild(dpalHeader);

        const dpalFooter = document.createElement('script');
        dpalFooter.type = 'text/javascript';
        dpalFooter.innerHTML = \`
          if (("undefined" !== typeof _satellite) && ("function" === typeof _satellite.pageBottom)) {
            _satellite.pageBottom();
          }\`;
        document.addEventListener("DOMContentLoaded", () => document.body.appendChild(dpalFooter));
      }());
`;
const pendoInclude = `
      if (location.origin === "https://developers.redhat.com" === true) {
        (function(apiKey){
          (function(p,e,n,d,o){var v,w,x,y,z;o=p[d]=p[d]||{};o._q=o._q||[];

          v=['initialize','identify','updateOptions','pageLoad','track'];for(w=0,x=v.length;w<x;++w)(function(m){

          o[m]=o[m]||function(){o._q[m===v[0]?'unshift':'push']([m].concat([].slice.call(arguments,0)));};})(v[w]);

          y=e.createElement(n);y.async=!0;y.src='https://cdn.pendo.io/agent/static/'+apiKey+'/pendo.js';

          z=e.getElementsByTagName(n)[0];z.parentNode.insertBefore(y,z);})(window,document,'script','pendo');
            pendo.initialize({
              visitor: {
                id: 'VISITOR-UNIQUE-ID'
              },
            });
        })("${process.env.REACT_APP_PENDO_API_KEY}");
      }
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headerRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The fragments must be injected imperatively rather than through
    // dangerouslySetInnerHTML: the header's shadow DOM arrives as declarative
    // shadow DOM, which innerHTML does not materialise. See utils/Chrome.ts.
    const loadFragment = async (path: string, host: HTMLDivElement | null, onReady?: (host: HTMLDivElement) => void) => {
      if (!host) {
        return;
      }

      try {
        const response = await fetch(path);
        if (!response.ok) {
          return;
        }
        setChromeHtml(host, await response.text());
        onReady?.(host);
      } catch {
        // Keep whatever the server-side SSI include produced.
      }
    };

    void loadFragment(CHROME_HEADER_PATH, headerRef.current, scopeNavSearchToApiCatalog);
    void loadFragment(CHROME_FOOTER_PATH, footerRef.current);
  }, []);
  return (
    <html lang="en">
      <head suppressHydrationWarning={true}>
        <link rel="icon" type="image/png" sizes="32x32" href={`${process.env.NEXT_PUBLIC_BASE_PATH}/favicon2023-32x32.png`} />
        <link rel="icon" type="image/png" sizes="16x16" href={`${process.env.NEXT_PUBLIC_BASE_PATH}/favicon2023-16x16.png`} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#000000" />
        <script suppressHydrationWarning={true} dangerouslySetInnerHTML={{ __html: analyticsInclude }}></script>
        <script suppressHydrationWarning={true} dangerouslySetInnerHTML={{ __html: pendoInclude }}></script>
        <link rel="stylesheet" href={CHROME_NAV_LIGHTDOM_STYLESHEET} />
        {CHROME_ELEMENT_MODULES.map((src) => (
          <script key={src} suppressHydrationWarning={true} type="module" src={src}></script>
        ))}
        <script suppressHydrationWarning={true} defer src={CHROME_ACCOUNT_DROPDOWN_SCRIPT}></script>
      </head>
      <body>
        <div className="rhd-m-max-width-xl">
          <div ref={headerRef} suppressHydrationWarning={true} dangerouslySetInnerHTML={{ __html: CHROME_HEADER_SSI_INCLUDE }}></div>
          {children}
          <div ref={footerRef} suppressHydrationWarning={true} dangerouslySetInnerHTML={{ __html: CHROME_FOOTER_SSI_INCLUDE }}></div>
        </div>
      </body>
    </html>
  );
}
