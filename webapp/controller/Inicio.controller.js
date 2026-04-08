sap.ui.define([
    "sap/ui/core/mvc/Controller",
    'sap/m/Token',
    "sap/m/MessageBox",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], (Controller, Token, MessageBox, Filter, FilterOperator) => {
    "use strict";

    return Controller.extend("capcarvalfront.controller.Inicio", {

        /**
         *  Método de inicialización del controlador
         * Se ejecuta automáticamente cuando se carga la vista.
         */
        onInit() {

            // Se obtiene el modelo de datos cargado en el Component (catálogos)
            var data = this.getOwnerComponent().getModel("data_model");

            // Se asigna a la vista con el nombre "data"
            this.getView().setModel(data, "data");

            // Inicializa estructuras del formulario
            this.initFormulario()
        },


        /**
         *  Inicializa los modelos y estructuras del formulario
         */
        initFormulario: function () {

            const oView = this.getView();

            const oMultiInput1 = this.getView().byId("multiInput1");

            // Validator para permitir ingresar múltiples valores (tokens)
            var fnValidator = function (args) {
                var text = args.text;

                return new Token({ key: text, text: text });
            };

            oMultiInput1.addValidator(fnValidator);

            //  Modelo para cabecera y posiciones (lista de materiales)
            oView.setModel(
                new sap.ui.model.json.JSONModel({ posiciones: [] }),
                "formdata"
            );

            //  Modelo temporal para el item que se está creando
            oView.setModel(
                new sap.ui.model.json.JSONModel({}),
                "dataitem"
            );

            //  Modelo para almacenar datos provenientes del backend
            const oBackendData = {
                materiales: []
            };

            const oBackendModel = new sap.ui.model.json.JSONModel(oBackendData);
            oView.setModel(oBackendModel, "databackend");
        },


        /**
         *  Busca materiales en backend a partir de los tokens ingresados
         */
        searchMaterial: function () {

            const oMultiInput = this.getView().byId("multiInput1");
            const oInputMaterial = this.getView().byId("_IDGenInput1");
            const oInputMaterialDesc = this.getView().byId("_IDGenInput2");
            const oModel = this.getView().getModel();

            //  Indicador de carga
            const oBusyDialog = new sap.m.BusyDialog({
                text: "Buscando materiales, por favor espera..."
            });

            oBusyDialog.open();

            //1. Obtener tokens
            const aTokens = oMultiInput.getTokens();

            //2. Validar que haya tokens
            if (!aTokens || aTokens.length === 0) {

                sap.m.MessageBox.warning(
                    "Agrega al menos un criterio de búsqueda antes de continuar.",
                    {
                        title: "Sin criterios de búsqueda",
                        actions: [sap.m.MessageBox.Action.OK]
                    }
                );

                // Bloquea inputs si no hay criterios
                oInputMaterial.setEditable(false);
                oInputMaterial.setValue(null)
                oInputMaterialDesc.setValue(null)

                oBusyDialog.close();
                return;
            }

            //3. Extraer valores de los tokens
            const aMateriales = aTokens.map(token => token.getKey() || token.getText());

            console.log("Materiales a buscar:", aMateriales);

            //4. Llamar backend (CAP action)
            oModel.create("/getMateriales", {
                materiales: aMateriales
            }, {
                success: function (oData) {

                    const aResults = oData?.results || [];

                    console.log("Respuesta backend:", aResults);

                    if (aResults.length > 0) {

                        //5. Guardar en modelo databackend
                        this.getView()
                            .getModel("databackend")
                            .setProperty("/materiales", aResults);

                        //6. Habilitar input
                        oInputMaterial.setEditable(true);

                    } else {

                        sap.m.MessageBox.information(
                            "No se encontraron materiales con los criterios ingresados.",
                            {
                                title: "Sin resultados"
                            }
                        );

                        oInputMaterial.setEditable(false);
                    }

                    oBusyDialog.close();

                    // Limpia inputs
                    oInputMaterial.setValue(null)
                    oInputMaterialDesc.setValue(null)

                }.bind(this),

                error: function (oError) {

                    console.error("❌ Error al consultar materiales:", oError);

                    sap.m.MessageBox.error(
                        "Ocurrió un error al consultar los materiales. Intenta nuevamente.",
                        {
                            title: "Error en la consulta"
                        }
                    );

                    //7. Bloquear input si falla
                    oInputMaterial.setEditable(false);
                    oInputMaterial.setValue(null)
                    oInputMaterialDesc.setValue(null)

                    oBusyDialog.close();

                }.bind(this)
            });
        },


        /**
         *  Abre el Value Help de materiales
         */
        onValueHelpMaterial: function (oEvent) {

            const oBusyDialog = new sap.m.BusyDialog({
                text: "Cargando materiales, por favor espera..."
            });

            oBusyDialog.open();

            const dialog = this.getView().byId("selectDialogMaterial");
            dialog.open();

            oBusyDialog.close();
        },


        /**
         *  Maneja la selección de un material en el Value Help
         */
        onMaterialClose: function (oEvent) {

            var oSelectedItem = oEvent.getParameter("selectedItem");

            if (!oSelectedItem) {
                oEvent.getSource().getBinding("items").filter([]);
                return;
            }

            // Obtiene la ruta del objeto seleccionado
            var itemPath = oSelectedItem.oBindingContexts.databackend.sPath;

            // Obtiene el objeto del modelo
            var objItem = this.getView().getModel("databackend").getProperty(itemPath)
            var oModelDatos = this.getView().getModel("dataitem")

            // Guarda el material seleccionado
            oModelDatos.setProperty("/material", `( ${objItem.cod} ) ${objItem.desc}`)
            oModelDatos.setProperty("/material_cod", `${objItem.cod}`)
            oModelDatos.setProperty("/material_tipo", `${objItem.tipo}`)
            oModelDatos.setProperty("/material_und", `${objItem.und}`)
            oModelDatos.setProperty("/material_desc", `${objItem.desc}`)

            oEvent.getSource().getBinding("items").filter([]);
        },


        /**
         *  Filtro dinámico del Value Help
         */
        onValueHelpSearchMaterial: function (oEvent) {

            var sValue = oEvent.getParameter("value");

            var oFilter_cod = new Filter("cod", FilterOperator.Contains, sValue);
            var oFilter_nombre = new Filter("desc", FilterOperator.Contains, sValue);

            var oTableSearchState = new Filter({
                filters: [oFilter_cod, oFilter_nombre],
                and: false
            });

            oEvent.getSource().getBinding("items").filter(oTableSearchState);
        },


        /**
         *  Agrega un material a la lista
         */
        savePos: function () {

            const oView = this.getView();
            const oFormModel = oView.getModel("formdata");
            const oItemModel = oView.getModel("dataitem");

            const material = oItemModel.getProperty("/material");
            const cant = oItemModel.getProperty("/cant");
            const centro = oItemModel.getProperty("/cc");
            const cuenta = oItemModel.getProperty("/cuenta");
            const proveedor = oItemModel.getProperty("/proveedor");

            // Validación
            if (!material || !centro || !proveedor || !cuenta || !cant || Number(cant) === 0) {

                sap.m.MessageBox.warning(
                    "Completa los campos obligatorios antes de agregar el material.",
                    {
                        title: "Información incompleta"
                    }
                );

                return;
            }

            const item = { ...oItemModel.getData() };

            const posiciones = oFormModel.getProperty("/posiciones") || [];

            // Agregar nuevo item
            oFormModel.setProperty("/posiciones", [...posiciones, item]);

            // Limpiar modelo temporal
            oItemModel.setData({});

            // Feedback al usuario
            sap.m.MessageToast.show(
                "Material agregado correctamente.",
                { duration: 2000 }
            );
        },


        /**
         *  Elimina un material de la lista
         */
        onDeleteitem: async function (oEvent) {

            const oBusyDialog = new sap.m.BusyDialog({
                text: "Eliminando item, por favor espera..."
            });

            const path = oEvent.oSource.oPropagatedProperties.oBindingContexts.formdata.sPath
            let index = parseInt(path.split("/").pop());
            let pos = this.getView().getModel("formdata").getProperty("/posiciones");

            try {

                oBusyDialog.open();

                pos.splice(index, 1);

                this.getView().getModel("formdata").setProperty("/posiciones", pos);

                sap.m.MessageToast.show(
                    "Material eliminado correctamente.",
                    { duration: 2000 }
                );

            } catch (error) {

                console.error("Error al eliminar la posicion:", error);
                sap.m.MessageBox.error("No se pudo eliminar la posicion.");

            } finally {

                oBusyDialog.close();
            }
        },


        /**
         *  Valida los campos obligatorios del formulario
         */
        validarCampos: function (data) {

            var errores = [];

            if (!data.sociedad) {
                errores.push("La sociedad es obligatoria.");
            }

            if (!data.clasedoc) {
                errores.push("Clase de documento es obligatoria.");
            }

            if (!data.listado || data.listado.length === 0) {
                errores.push("Debe agregar al menos un material en la lista.");
            }

            if (errores.length > 0) {

                sap.m.MessageBox.error(
                    "No se puede enviar el formulario por las siguientes razones:\n\n• " +
                    errores.join("\n• ")
                );

                return false;
            }

            return true;
        },


        /**
         *  Construye el payload y ejecuta la automatización BPA
         */
        peticionPOSTBPA: function () {

            var that = this;
            var oModel = this.getOwnerComponent().getModel();
            var oDataModel = this.getView().getModel("formdata");
            var fecha_in = this.getView().byId("_IDGenDatePicker_fecha")

            if (!oDataModel) {
                sap.m.MessageToast.show("El modelo con los datos no está disponible.");
                return;
            }

            var posiciones = oDataModel.getProperty("/posiciones") || [];

            var listado = posiciones.map(item => {
                return {
                    material_cod: item.material_cod,
                    material_desc: "",
                    cant: item.cant,
                    material_und: item.material_und,
                    material_tipo: item.material_tipo,
                    centro: item.cc,
                    cuenta: item.cuenta,
                    proveedor: item.proveedor
                };
            });

            var formularioData = {
                clasedoc: oDataModel.getProperty("/clasedoc") || "",
                sociedad: oDataModel.getProperty("/sociedad") || "",
                nota: oDataModel.getProperty("/nota") || "",
                listado: listado || []
            };

            if (this.validarCampos(formularioData)) {

                console.log("Respuesta a BPA:", formularioData);

                var payload = {
                    input: {
                        "solped": formularioData
                    }
                };

                console.log(payload)

                var payloadString = JSON.stringify(payload);

                MessageBox.information(
                    "La automatización se ha iniciado correctamente.",
                    {
                        title: "Automatización en ejecución",
                        actions: [MessageBox.Action.OK],
                        emphasizedAction: MessageBox.Action.OK
                    }
                );

                //this.initFormulario()
                console.log(payloadString)

                /*oModel.read(`/BPA`, {
                    urlParameters: {
                        input: `'${payloadString}'`
                    },
                    success: function (oData, response) {

                        MessageBox.information(
                            "La automatización se ha iniciado correctamente.",
                            {
                                title: "Automatización en ejecución",
                                actions: [MessageBox.Action.OK],
                                emphasizedAction: MessageBox.Action.OK
                            }
                        );

                        this.initFormulario()

                    }.bind(this),

                    error: function (oError) {

                        console.error("❌ Error al ejecutar la automatización:", oError);
                        MessageBox.error("Error al ejecutar la automatización.");
                    }
                })*/
            }
        },

    });
});