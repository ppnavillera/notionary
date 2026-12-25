import { SETUP_URL } from "../../config";
import { AppError, needsNotionReconnect, Result } from "../../types";
import * as S from "../App.styles";
import { LoginLink } from "./LoginLink";

interface Props {
  result: Result;
  saveError: AppError | null;
  onHome: () => void;
  onRetry: () => void;
  onSave: () => void;
}

function TagRow({ label, items }: { label: string; items: string[] | null }) {
  if (!items) return null;
  return (
    <S.LongRow>
      <S.Key>{label}</S.Key>
      <S.TagContainer>
        {items.map((item) => (
          <S.Tag key={item}>{item}</S.Tag>
        ))}
      </S.TagContainer>
    </S.LongRow>
  );
}

function TextRow({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <S.LongRow>
      <S.Key>{label}</S.Key>
      <S.Value>{value}</S.Value>
    </S.LongRow>
  );
}

export function ResultView({
  result,
  saveError,
  onHome,
  onRetry,
  onSave,
}: Props) {
  return (
    <S.ResponseSection>
      <S.Header>
        <S.WordTitle>{result.word}</S.WordTitle>
        <S.Pronunciation>{result.pronunciation}</S.Pronunciation>
      </S.Header>
      <S.RowsContainer>
        <TextRow label="Definition 1:" value={result.definition1} />
        <TextRow label="Definition 2:" value={result.definition2} />
        <TextRow label="Example:" value={result.example} />
        <TagRow label="Synonyms:" items={result.synonyms} />
        <TagRow label="Antonyms:" items={result.antonyms} />
      </S.RowsContainer>
      {saveError && (
        <S.ErrorBanner role="alert">
          <S.ErrorDetail>Could not save: {saveError.message}</S.ErrorDetail>
          {saveError.status === 401 && <LoginLink label="Log in again" />}
          {needsNotionReconnect(saveError) && (
            <a href={SETUP_URL} target="_blank" rel="noopener noreferrer">
              Reconnect Notion
            </a>
          )}
        </S.ErrorBanner>
      )}
      <S.ButtonContainer>
        {/* 왼쪽 (Tertiary Action) */}
        <S.GhostButton onClick={onHome}>Home</S.GhostButton>

        {/* 오른쪽 (Primary/Secondary Actions) */}
        <S.ActionGroup>
          <S.SecondaryButton onClick={onRetry}>Retry</S.SecondaryButton>
          <S.PrimaryButton onClick={onSave}>
            {saveError ? "Retry save" : "Save"}
          </S.PrimaryButton>
        </S.ActionGroup>
      </S.ButtonContainer>
    </S.ResponseSection>
  );
}
