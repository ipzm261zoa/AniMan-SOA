import Image from "next/image";
import {ChangeEventHandler, ReactNode} from "react";
import {Card} from "@/components/ui/Card";
import {buttonClasses} from "@/components/ui/button";
import {UploadIcon} from "@/components/ui/icons";

export const entityFormGridClassName =
    "grid grid-cols-1 gap-5 [&>*]:min-w-0 lg:grid-cols-[236px_minmax(0,1fr)_minmax(0,1fr)]";

export const formStackClassName = "flex flex-col gap-2 media-form";

type FormSectionProps = {
    children: ReactNode;
    className?: string;
    title: string;
};

type ImageUploadFieldProps = {
    alt: string;
    emptyLabel?: string;
    imageUrl: string;
    onChange: ChangeEventHandler<HTMLInputElement>;
};

type FormSideActionsProps = {
    error?: string;
    submitLabel: string;
};

export function FormSection({children, className = "", title}: FormSectionProps) {
    return (
        <Card className={`grid content-start gap-3 [&>*]:min-w-0 ${className}`} pad="lg">
            <h2 className="text-[15px] font-bold text-am-ink">{title}</h2>
            {children}
        </Card>
    );
}

export function ImageUploadField({
    alt,
    emptyLabel = "Додати зображення",
    imageUrl,
    onChange,
}: ImageUploadFieldProps) {
    return (
        <label className="relative flex aspect-2/3 max-h-[353px] w-full cursor-pointer items-center justify-center overflow-hidden rounded-am-sm border-2 border-dashed border-am-border-strong bg-am-surface-2 text-am-ink-3 transition hover:border-am-primary hover:bg-am-primary-soft">
            {imageUrl ? (
                <Image src={imageUrl} alt={alt} fill sizes="236px" className="object-contain" loading="lazy" />
            ) : (
                <span className="flex flex-col items-center justify-center gap-2 px-4 text-center">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-am-sm border border-am-border bg-am-surface text-am-ink-3">
                        <UploadIcon size={20} />
                    </span>
                    <span className="text-[13px] font-semibold text-am-ink-2">{emptyLabel}</span>
                    <span className="text-[11px]">JPEG / PNG / WebP</span>
                </span>
            )}
            <input type="file" accept="image/*" className="hidden" onChange={onChange} />
        </label>
    );
}

export function FormSideActions({error, submitLabel}: FormSideActionsProps) {
    return (
        <div className="flex flex-col gap-2.5">
            <button className={buttonClasses({variant: "primary", full: true})} type="submit">
                {submitLabel}
            </button>
            {error && (
                <p className="rounded-am-sm border border-am-danger-soft bg-am-danger-soft p-2 text-sm text-am-danger-ink">
                    {error}
                </p>
            )}
        </div>
    );
}
