"use client";

import Link from "next/link";

export default function PageError({ retry }: { retry: () => void }) {
  return <>
    <h1>Не удалось загрузить страницу</h1>
    <p>Попробуйте ещё раз через несколько секунд.</p>
    <p><button onClick={retry}>Повторить загрузку</button></p>
    <Link href="/">На главную</Link>
  </>;
}
