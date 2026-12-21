import type {ChangeEvent, Dispatch, SetStateAction} from "react";

type ImageGenreFormState = {
    imageUrl: string;
    genreIds: number[];
};

type ImageGenreFormChangeElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function createImageGenreFormHandlers<TForm extends ImageGenreFormState>(
    setForm: Dispatch<SetStateAction<TForm>>,
    setImageFile: Dispatch<SetStateAction<File | null>>,
) {
    const handleChange = (e: ChangeEvent<ImageGenreFormChangeElement>) => {
        const target = e.target;
        const {name, value} = target;

        if (target instanceof HTMLInputElement && target.type === "checkbox") {
            const {checked} = target;
            setForm((form) => ({
                ...form,
                genreIds: checked
                    ? [...form.genreIds, Number(value)]
                    : form.genreIds.filter((id) => id !== Number(value)),
            }));
            return;
        }

        setForm((form) => ({
            ...form,
            [name]: value,
        }));
    };

    const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];

        if (!file) {
            return;
        }

        setImageFile(file);
        setForm((form) => ({
            ...form,
            imageUrl: URL.createObjectURL(file),
        }));
    };

    return {
        handleChange,
        handleImageChange,
    };
}
