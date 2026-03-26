import './globals.css';

export const metadata = {
  title: 'Digital NI March Chart Generator',
  description: 'Military Night March Chart Tool',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}