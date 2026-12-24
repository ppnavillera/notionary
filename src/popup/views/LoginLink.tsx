import { LOGIN_URL } from "../../config";

export function LoginLink({ label }: { label: string }) {
  return (
    <a href={LOGIN_URL} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}
