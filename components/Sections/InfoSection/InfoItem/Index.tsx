import { FC } from "react";

interface InfoItemProps {
  number: string;
  title: string;
  description: string;
}

export const InfoItem:FC<InfoItemProps> = ({ number, title, description }) => {
  return (
    <div
      className="w-full md:w-1/2 items-start py-4"
    >
      <div className="w-8 mb-5 text-primary">
        <span className="inline-block py-2 px-4 mr-4 text-xs font-semibold bg-primary text-white rounded">
          {number}
        </span>
      </div>
      <div>
        <h3 className="mb-2 text-xl font-semibold font-heading">{title}</h3>
        <p className="text-muted leading-loose text-sm">{description}</p>
      </div>
    </div>
  );
};