import "./globals.css";

export const metadata = {
  title: "Domino NextJS App",
  description: "NextJS application deployed on Domino Data Lab",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
