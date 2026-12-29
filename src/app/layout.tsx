import type { Metadata, Viewport } from "next";
import { Vazirmatn, Geist_Mono, Amiri } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { QueryProvider } from "@/components/query-provider";

const vazir = Vazirmatn({
  variable: "--font-vazir",
  subsets: ["arabic", "latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const amiri = Amiri({
  variable: "--font-amiri",
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "رویش | پلتفرم هوشمند رشد دانش‌آموز",
  description:
    "رویش — پلتفرم ملی هوشمند رشد، یادگیری و پرورش دانش‌آموز. قرآن هوشمند، نماز، یادگیری اجتماعی، گیمیفیکیشن و دستیار هوشمند برای نسل جدید دانش‌آموزان ایران.",
  keywords: [
    "رویش",
    "آموزش و پرورش",
    "معاونت پرورشی",
    "قرآن هوشمند",
    "نماز",
    "یادگیری هوشمند",
    "دانش‌آموز",
    "پلتفرم آموزشی",
  ],
  authors: [{ name: "معاونت پرورشی و فرهنگی آموزش‌وپرورش" }],
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "رویش | پلتفرم هوشمند رشد دانش‌آموز",
    description:
      "قرآن هوشمند، نماز، یادگیری، گیمیفیکیشن و دستیار هوشمند — همه در یک پلتفرم.",
    siteName: "رویش",
    type: "website",
    locale: "fa_IR",
  },
  twitter: {
    card: "summary_large_image",
    title: "رویش | پلتفرم هوشمند رشد دانش‌آموز",
    description: "قرآن هوشمند، نماز، یادگیری و دستیار هوشمند در یک پلتفرم.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0f766e" },
    { media: "(prefers-color-scheme: dark)", color: "#042f2e" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body
        className={`${vazir.variable} ${geistMono.variable} ${amiri.variable} font-sans antialiased bg-background text-foreground min-h-screen`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <QueryProvider>
            {children}
            <Toaster />
            <Sonner position="top-center" richColors closeButton />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
