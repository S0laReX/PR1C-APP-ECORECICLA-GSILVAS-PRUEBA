import type {ReactNode} from 'react';
import {StoreProvider} from '../store/Provider';
import './globals.css';
import {AppShell} from '../shared/components/templates/AppShell';
import {connection} from 'next/server';
export default async function RootLayout({children}:{children:ReactNode}) {
 await connection();
 return <html lang="es"><body><StoreProvider><AppShell>{children}</AppShell></StoreProvider></body></html>;
}
