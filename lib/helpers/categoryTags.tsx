import { FC } from "react";

interface CategoryTagsProps { 
    categories: string [] | { name: string } []; 
    handleCategoryClick: (category: string) => void;
    isActive: (category: string) => boolean;
}

export const CategoryTags: FC<CategoryTagsProps> = ({ categories, handleCategoryClick, isActive }) => {
    return (
        <div className="flex flex-wrap gap-5 mt-8 justify-center cursor-pointer mb-6">
            {categories.map((category: string | { name: string}) => {
                const categoryName = typeof category === "string" ? category : category.name; 
                return (
                    <span
                        key={categoryName}
                        onClick={() => handleCategoryClick(categoryName)}
                        className={`text-xs font-semibold border rounded-full inline-flex items-center px-2.5 py-1 cursor-pointer transition-colors ${
                            isActive(categoryName) ? "bg-primary border-primary text-white" : "bg-white border-border text-secondary hover:border-primary hover:text-primary"
                        }`}
                    >
                        {categoryName === "all" ? "ALL" : categoryName}
                    </span>
                )
            })}
        </div>
    )
}