import { AppError, searchErrorTitle } from "../../types";
import * as S from "../App.styles";
import { LoginLink } from "./LoginLink";

interface Props {
  error: AppError;
  onRetry: () => void;
  onHome: () => void;
}

export function ErrorView({ error, onRetry, onHome }: Props) {
  return (
    <S.ErrorContainer role="alert">
      <S.ErrorTitle>{searchErrorTitle(error)}</S.ErrorTitle>
      <S.ErrorDetail>{error.message}</S.ErrorDetail>
      {error.status === 401 && <LoginLink label="Log in again" />}
      <S.ActionGroup>
        <S.SecondaryButton onClick={onHome}>Home</S.SecondaryButton>
        <S.PrimaryButton onClick={onRetry}>Retry</S.PrimaryButton>
      </S.ActionGroup>
    </S.ErrorContainer>
  );
}
