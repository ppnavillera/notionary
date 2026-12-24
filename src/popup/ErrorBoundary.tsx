import { Component, ReactNode } from "react";
import * as S from "./App.styles";

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <S.Body>
        <S.Container>
          <S.ErrorContainer role="alert">
            <S.ErrorTitle>Something went wrong</S.ErrorTitle>
            <S.PrimaryButton onClick={() => window.location.reload()}>
              Reload
            </S.PrimaryButton>
          </S.ErrorContainer>
        </S.Container>
      </S.Body>
    );
  }
}
