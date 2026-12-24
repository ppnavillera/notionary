import { FormEvent } from "react";
import * as S from "../App.styles";

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSearch: (word: string) => void;
}

export function SearchView({ value, onChange, onSearch }: Props) {
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSearch(value);
  };

  return (
    <S.InputSection>
      <S.Title>Notionary</S.Title>
      <S.Form onSubmit={onSubmit}>
        <S.Input
          type="text"
          aria-label="English word"
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Enter a word"
        />
        <S.SubmitButton type="submit" disabled={!value.trim()}>
          Search
        </S.SubmitButton>
      </S.Form>
    </S.InputSection>
  );
}
