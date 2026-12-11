"use client";

import { Children, isValidElement, useId, type ComponentProps, type ComponentType, type ReactNode } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input as UiInput } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Textarea as UiTextarea } from "@/components/ui/textarea";
import {
  Select as UiSelect,
  SelectContent,
  SelectGroup,
  SelectItem as UiSelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

type InputProps = ComponentProps<typeof UiInput> & {
  isRequired?: boolean;
  isDisabled?: boolean;
  inputDir?: "ltr" | "rtl" | "auto";
  fieldClassName?: string;
  leadingIcon?: ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
};

export function InputBase({
  isRequired, isDisabled, inputDir, fieldClassName,
  leadingIcon: LeadingIcon, className, ...props
}: InputProps) {
  const inputProps = {
    ...props,
    required: isRequired ?? props.required,
    disabled: isDisabled ?? props.disabled,
    dir: inputDir ?? props.dir,
  };
  if (!LeadingIcon) return <UiInput className={cn(fieldClassName, className)} {...inputProps} />;
  return (
    <InputGroup className={fieldClassName}>
      <InputGroupInput className={className} {...inputProps} />
      <InputGroupAddon><LeadingIcon aria-hidden /></InputGroupAddon>
    </InputGroup>
  );
}

export function Input({ label, hint, fieldClassName, id, onChange, ...props }: Omit<InputProps, "onChange"> & {
  label: ReactNode;
  hint?: string;
  onChange?: (value: string) => void;
}) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  return (
    <Field className={fieldClassName}>
      <FieldLabel htmlFor={controlId}>{label}</FieldLabel>
      <InputBase {...props} id={controlId} onValueChange={onChange} aria-describedby={hint ? `${controlId}-hint` : props["aria-describedby"]} />
      {hint && <FieldDescription id={`${controlId}-hint`}>{hint}</FieldDescription>}
    </Field>
  );
}

export function Textarea({
  label, onChange, isRequired, id, ...props
}: Omit<ComponentProps<"textarea">, "onChange"> & { label: string; onChange?: (value: string) => void; isRequired?: boolean }) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  return (
    <Field>
      <FieldLabel htmlFor={controlId}>{label}</FieldLabel>
      <UiTextarea {...props} id={controlId} required={isRequired ?? props.required} onChange={onChange ? (event) => onChange(event.target.value) : undefined} />
    </Field>
  );
}

export function Select({
  "aria-label": ariaLabel, selectedKey, onSelectionChange, children, placeholder, className, isDisabled,
}: {
  "aria-label": string;
  selectedKey: string | number | null;
  onSelectionChange: (value: string) => void;
  children: ReactNode;
  placeholder?: string;
  className?: string;
  isDisabled?: boolean;
}) {
  const items = Children.toArray(children).flatMap((child) => {
    if (!isValidElement<ComponentProps<typeof SelectItem>>(child) || child.type !== SelectItem) return [];
    const { id, textValue, children: label } = child.props;
    return [{ value: String(id), label: optionLabel(id, label, textValue) }];
  });
  return (
    <UiSelect items={items} value={selectedKey == null ? null : String(selectedKey)} disabled={isDisabled}
      onValueChange={(value) => { if (value != null) onSelectionChange(String(value)); }}>
      <SelectTrigger aria-label={ariaLabel} className={className ?? "w-full"}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        <SelectGroup>{children}</SelectGroup>
      </SelectContent>
    </UiSelect>
  );
}

function optionLabel(id: string | number, content: ReactNode, fallback?: string) {
  const label = Children.toArray(content).filter((child) => typeof child === "string" || typeof child === "number").join("");
  return label || fallback || String(id);
}

export function SelectItem({ id, textValue, children }: { id: string | number; textValue?: string; children: ReactNode }) {
  return <UiSelectItem value={String(id)} label={optionLabel(id, children, textValue)}>{children}</UiSelectItem>;
}
