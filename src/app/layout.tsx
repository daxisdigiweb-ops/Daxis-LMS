import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";
...
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});
...
<body
        className={`${inter.variable} antialiased`}
      >
        <AuthProvider>
          <TenantProvider>
            <TenantBranding />
            <TooltipProvider>
              <Toaster />
              {children}
            </TooltipProvider>
          </TenantProvider>
        </AuthProvider>
        {/* WARNING FOR AGENT: DO NOT REMOVE THIS SCRIPT */}
        <Script src="https://cdn.jsdelivr.net/gh/IdeavoAI/ideavo-scripts@latest/scripts/ideavo.min.js" />
      </body>
    </html>
  );
}
