import { FC, useState } from 'react';
import { IoIosCloseCircleOutline } from "react-icons/io";
import { LoginForm } from '@/components/Auth/Login';
import { CreateAccount } from '@/components/Auth/CreateAccount/CreateAccount';
import { ResetPassword } from '@/components/Auth/ResetPassword/ResetPassword';
import { Modal } from "@/components/Modal";

interface LoginModalProps {
    isOpen: boolean;
    onClose: () => void;
    className? : string;
}

export const LoginModal: FC<LoginModalProps> = ({ isOpen, onClose, className }) => {
    const [isAccountCreated, setIsAccountCreated] = useState(true);
    const [isResetPassword, setIsResetPassword] = useState(false);
    

    // Signing in from the modal keeps the learner on the page they were reading.
    const returnTo = typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : undefined;

    const toggleState = (setStateFunction: React.Dispatch<React.SetStateAction<boolean>>) => {
        setStateFunction(prevState => !prevState);
    };

    return (
        <Modal isOpen={isOpen} className="bg-white rounded-md">
            <button onClick={onClose} className="mt-2 text-primary text-2xl pl-2">
                <IoIosCloseCircleOutline />
            </button>

            {!isResetPassword ? (
                isAccountCreated ? (
                    <LoginForm
                        signIn={() => toggleState(setIsAccountCreated)}
                        resetPassword={() => toggleState(setIsResetPassword)}
                        returnTo={returnTo}
                        onSignedIn={onClose}
                    />
                ) : (
                    <CreateAccount
                        signIn={() => toggleState(setIsAccountCreated)}
                        returnTo={returnTo}
                    />
                )
            ) : (
                <ResetPassword
                    resetPassword={() => toggleState(setIsResetPassword)}
                    onClose={onClose}
                />
            )}
        </Modal>
    );
};