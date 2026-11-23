import Link from "next/link";

export default function NotFound() {
  return <>
    <h1>Страница недоступна</h1>
    <p>Проверьте адрес и доступ к странице.</p>
    <Link href="/">На главную</Link>
  </>;
}
