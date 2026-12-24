import { useState } from "react";
import * as S from "../App.styles";

interface Props {
  url: string | null;
  onHome: () => void;
}

export function SavedView({ url, onHome }: Props) {
  const [copyStatus, setCopyStatus] = useState("");

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus("Copied");
    } catch (error) {
      console.error("Error copying URL:", error);
      setCopyStatus("Could not copy. Open the link instead.");
    }
  };

  return (
    <S.SuccessContainer>
      <S.SuccessIcon aria-hidden="true">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="48"
          height="48"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
          <polyline points="22 4 12 14.01 9 11.01"></polyline>
        </svg>
      </S.SuccessIcon>
      <S.SuccessMessage role="status">Saved to Notion!</S.SuccessMessage>
      {url && (
        <S.UrlContainer>
          <S.StyledLink href={url} target="_blank" rel="noopener noreferrer">
            {url.length > 25 ? `${url.substring(0, 25)}...` : url}
          </S.StyledLink>
          <S.CopyButton onClick={() => void copy(url)}>Copy</S.CopyButton>
        </S.UrlContainer>
      )}
      <S.Status role="status">{copyStatus}</S.Status>
      <S.PrimaryButton onClick={onHome}>Search Another Word</S.PrimaryButton>
    </S.SuccessContainer>
  );
}
